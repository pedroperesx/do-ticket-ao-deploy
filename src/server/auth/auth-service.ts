import { and, eq, gte, isNull, lt, lte, or, sql } from 'drizzle-orm'
import { normalizeEmail } from '@/lib/validation'
import type { Clock } from '../clock'
import { loginAttempts, users, type UserRole } from '../db/schema'
import type { Db } from '../db/types'
import { LOCKOUT_DURATION_MS, MAX_FAILED_ATTEMPTS } from '../security-config'
import { argon2Hasher, type PasswordHasher } from './password'

export type AuthenticatedUser = {
  id: string
  name: string
  role: UserRole
  sessionVersion: number
  mustChangePassword: boolean
}

export type AuthenticationResult =
  | { ok: true; user: AuthenticatedUser; loginAt: number }
  | { ok: false; reason: 'invalid_credentials' | 'locked' }

export type AuthDeps = { db: Db; clock: Clock; hasher?: PasswordHasher }

/**
 * Autentica por e-mail e senha aplicando o bloqueio por tentativas (RF-1, RF-2, RF-3, RF-10).
 * Não revela se o e-mail existe: a verificação de hash roda sempre e o contador vale para
 * qualquer e-mail.
 */
export async function authenticate(
  deps: AuthDeps,
  input: { email: string; password: string },
): Promise<AuthenticationResult> {
  const { db, clock } = deps
  const hasher = deps.hasher ?? argon2Hasher
  const email = normalizeEmail(input.email)
  const now = clock.now()

  const [attempt] = await db
    .select({
      lockedUntil: loginAttempts.lockedUntil,
      failedCount: loginAttempts.failedCount,
      lastFailedAt: loginAttempts.lastFailedAt,
    })
    .from(loginAttempts)
    .where(eq(loginAttempts.email, email))
    .limit(1)

  if (attempt?.lockedUntil && attempt.lockedUntil.getTime() > now.getTime()) {
    return { ok: false, reason: 'locked' }
  }

  const windowStart = new Date(now.getTime() - LOCKOUT_DURATION_MS)
  const lockExpired = Boolean(attempt?.lockedUntil)
  // Tentativas esgotadas sem bloqueio gravado (requisição interrompida antes de gravá-lo)
  // também expiram após LOCKOUT_DURATION_MS, para o e-mail não ficar preso para sempre.
  const staleExhausted =
    attempt !== undefined &&
    !attempt.lockedUntil &&
    attempt.failedCount >= MAX_FAILED_ATTEMPTS &&
    (attempt.lastFailedAt?.getTime() ?? 0) <= windowStart.getTime()
  if (lockExpired || staleExhausted) {
    // Bloqueio expirado: o contador recomeça do zero.
    await db
      .update(loginAttempts)
      .set({ failedCount: 0, lockedUntil: null })
      .where(
        and(
          eq(loginAttempts.email, email),
          or(
            lte(loginAttempts.lockedUntil, now),
            and(
              isNull(loginAttempts.lockedUntil),
              gte(loginAttempts.failedCount, MAX_FAILED_ATTEMPTS),
              or(isNull(loginAttempts.lastFailedAt), lte(loginAttempts.lastFailedAt, windowStart)),
            ),
          ),
        ),
      )
  }

  // A tentativa é reservada antes de verificar a senha, num único comando atômico: requisições
  // simultâneas não conseguem testar mais de MAX_FAILED_ATTEMPTS senhas por janela de bloqueio.
  const slot = await reserveAttempt(db, email, now)
  if (slot === null) return { ok: false, reason: 'locked' }

  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      role: users.role,
      active: users.active,
      passwordHash: users.passwordHash,
      sessionVersion: users.sessionVersion,
      mustChangePassword: users.mustChangePassword,
    })
    .from(users)
    .where(eq(users.email, email))
    .limit(1)

  const passwordMatches = user
    ? await hasher.verifyPassword(user.passwordHash, input.password)
    : await hasher.verifyAgainstDummy(input.password)

  if (!user || !passwordMatches || !user.active) {
    if (slot >= MAX_FAILED_ATTEMPTS) await lock(db, email, now)
    return { ok: false, reason: 'invalid_credentials' }
  }

  await db.delete(loginAttempts).where(eq(loginAttempts.email, email))

  return {
    ok: true,
    user: {
      id: user.id,
      name: user.name,
      role: user.role,
      sessionVersion: user.sessionVersion,
      mustChangePassword: user.mustChangePassword,
    },
    loginAt: now.getTime(),
  }
}

/**
 * Conta a tentativa (ela só é apagada se o login der certo) e devolve o seu número na janela,
 * ou `null` se o e-mail está bloqueado ou se as tentativas da janela já foram usadas.
 */
async function reserveAttempt(db: Db, email: string, now: Date): Promise<number | null> {
  const [row] = await db
    .insert(loginAttempts)
    .values({ email, failedCount: 1, lastFailedAt: now })
    .onConflictDoUpdate({
      target: loginAttempts.email,
      set: { failedCount: sql`${loginAttempts.failedCount} + 1`, lastFailedAt: now },
      setWhere: and(
        isNull(loginAttempts.lockedUntil),
        lt(loginAttempts.failedCount, MAX_FAILED_ATTEMPTS),
      ),
    })
    .returning({ failedCount: loginAttempts.failedCount })
  return row ? row.failedCount : null
}

/** Grava o bloqueio uma única vez: tentativas posteriores não o prolongam (RF-3). */
async function lock(db: Db, email: string, now: Date): Promise<void> {
  await db
    .update(loginAttempts)
    .set({ lockedUntil: new Date(now.getTime() + LOCKOUT_DURATION_MS) })
    .where(and(eq(loginAttempts.email, email), isNull(loginAttempts.lockedUntil)))
}

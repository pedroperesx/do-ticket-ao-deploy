import { and, eq, lte, sql } from 'drizzle-orm'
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
    .select({ lockedUntil: loginAttempts.lockedUntil })
    .from(loginAttempts)
    .where(eq(loginAttempts.email, email))
    .limit(1)

  if (attempt?.lockedUntil) {
    if (attempt.lockedUntil.getTime() > now.getTime()) {
      return { ok: false, reason: 'locked' }
    }
    // Bloqueio expirado: o contador recomeça do zero.
    await db
      .update(loginAttempts)
      .set({ failedCount: 0, lockedUntil: null })
      .where(and(eq(loginAttempts.email, email), lte(loginAttempts.lockedUntil, now)))
  }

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
    await registerFailure(db, email, now)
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

async function registerFailure(db: Db, email: string, now: Date): Promise<void> {
  const [row] = await db
    .insert(loginAttempts)
    .values({ email, failedCount: 1, lastFailedAt: now })
    .onConflictDoUpdate({
      target: loginAttempts.email,
      set: { failedCount: sql`${loginAttempts.failedCount} + 1`, lastFailedAt: now },
    })
    .returning({ failedCount: loginAttempts.failedCount })

  if (row && row.failedCount >= MAX_FAILED_ATTEMPTS) {
    await db
      .update(loginAttempts)
      .set({ lockedUntil: new Date(now.getTime() + LOCKOUT_DURATION_MS) })
      .where(eq(loginAttempts.email, email))
  }
}

import { and, asc, eq, sql } from 'drizzle-orm'
import { createUserSchema, fieldErrors, type CreateUserInput, type FieldErrors } from '@/lib/validation'

/** Entrada crua (ex.: vinda de FormData): validada pelo `createUserSchema`. */
export type CreateUserRawInput = { [K in keyof CreateUserInput]?: unknown }
import { argon2Hasher, type PasswordHasher } from '../auth/password'
import type { Clock } from '../clock'
import { users, type UserRole } from '../db/schema'
import type { Db } from '../db/types'

export const DUPLICATE_EMAIL_MESSAGE = 'Já existe um usuário com este e-mail.'
export const DEACTIVATE_SELF_MESSAGE = 'Você não pode desativar a sua própria conta.'
export const DEACTIVATE_LAST_ADMIN_MESSAGE = 'Não é possível desativar o último administrador ativo.'
export const DEACTIVATE_NOT_FOUND_MESSAGE = 'Usuário não encontrado ou já desativado.'

export type CreateUserResult = { ok: true; id: string } | { ok: false; fieldErrors: FieldErrors }

/** Erro de unicidade do PostgreSQL (23505), direto ou embrulhado pelo Drizzle. */
export function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error
  for (let depth = 0; depth < 5 && current; depth += 1) {
    if (typeof current === 'object' && (current as { code?: unknown }).code === '23505') return true
    current = (current as { cause?: unknown }).cause
  }
  return false
}

/** Cadastra usuário ativo e com troca de senha obrigatória (RF-8). */
export async function createUser(
  db: Db,
  input: CreateUserRawInput,
  hasher: PasswordHasher = argon2Hasher,
): Promise<CreateUserResult> {
  const parsed = createUserSchema.safeParse(input)
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) }
  const { name, email, role, password } = parsed.data

  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1)
  if (existing) return { ok: false, fieldErrors: { email: DUPLICATE_EMAIL_MESSAGE } }

  try {
    const [row] = await db
      .insert(users)
      .values({
        name,
        email,
        role,
        passwordHash: await hasher.hashPassword(password),
        active: true,
        mustChangePassword: true,
      })
      .returning({ id: users.id })
    if (!row) throw new Error('Cadastro não devolveu o id do usuário.')
    return { ok: true, id: row.id }
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, fieldErrors: { email: DUPLICATE_EMAIL_MESSAGE } }
    throw error
  }
}

export type UserListItem = {
  id: string
  name: string
  email: string
  role: UserRole
  active: boolean
  createdAt: Date
}

/** Lista para a administração (RF-9), com projeção explícita sem dados de senha. */
export function listUsers(db: Db): Promise<UserListItem[]> {
  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      active: users.active,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(asc(users.createdAt), asc(users.email))
}

export type DeactivateUserResult = { ok: true } | { ok: false; error: string }

/**
 * Desativação lógica (RF-10): `active = false` e `session_version + 1`, o que derruba as
 * sessões abertas. Recusa a própria conta e o último admin ativo.
 */
export async function deactivateUser(
  db: Db,
  clock: Clock,
  params: { actorId: string; targetId: string },
): Promise<DeactivateUserResult> {
  if (params.actorId === params.targetId) return { ok: false, error: DEACTIVATE_SELF_MESSAGE }
  const now = clock.now()

  return db.transaction(async (tx) => {
    const [target] = await tx
      .select({ id: users.id, role: users.role, active: users.active })
      .from(users)
      .where(eq(users.id, params.targetId))
      .for('update')
    if (!target || !target.active) return { ok: false, error: DEACTIVATE_NOT_FOUND_MESSAGE }

    if (target.role === 'admin') {
      const activeAdmins = await tx
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.role, 'admin'), eq(users.active, true)))
        .for('update')
      if (activeAdmins.length <= 1) return { ok: false, error: DEACTIVATE_LAST_ADMIN_MESSAGE }
    }

    await tx
      .update(users)
      .set({
        active: false,
        deactivatedAt: now,
        updatedAt: now,
        sessionVersion: sql`${users.sessionVersion} + 1`,
      })
      .where(eq(users.id, target.id))
    return { ok: true }
  })
}

import { eq, sql } from 'drizzle-orm'
import {
  changePasswordSchema,
  fieldErrors,
  MESSAGES,
  passwordNotEqualEmail,
  type ChangePasswordInput,
  type FieldErrors,
} from '@/lib/validation'
import { argon2Hasher, type PasswordHasher } from '../auth/password'
import type { Clock } from '../clock'
import { users } from '../db/schema'
import type { Db } from '../db/types'

export const WRONG_CURRENT_PASSWORD_MESSAGE = 'Senha atual incorreta.'

export type ChangePasswordResult = { ok: true } | { ok: false; fieldErrors: FieldErrors }

export type ChangePasswordRawInput = { userId: string } & { [K in keyof ChangePasswordInput]?: unknown }

/**
 * Troca de senha (RF-12): valida a política, confere a senha atual e incrementa
 * `session_version`, encerrando todas as sessões do usuário.
 */
export async function changePassword(
  db: Db,
  clock: Clock,
  input: ChangePasswordRawInput,
  hasher: PasswordHasher = argon2Hasher,
): Promise<ChangePasswordResult> {
  const parsed = changePasswordSchema.safeParse({
    currentPassword: input.currentPassword,
    newPassword: input.newPassword,
    confirmPassword: input.confirmPassword,
  })
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) }
  const { currentPassword, newPassword } = parsed.data

  const [user] = await db
    .select({ id: users.id, email: users.email, active: users.active, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, input.userId))
    .limit(1)
  if (!user || !user.active) {
    return { ok: false, fieldErrors: { currentPassword: WRONG_CURRENT_PASSWORD_MESSAGE } }
  }

  if (!passwordNotEqualEmail(newPassword, user.email)) {
    return { ok: false, fieldErrors: { newPassword: MESSAGES.passwordEqualsEmail } }
  }

  if (!(await hasher.verifyPassword(user.passwordHash, currentPassword))) {
    return { ok: false, fieldErrors: { currentPassword: WRONG_CURRENT_PASSWORD_MESSAGE } }
  }

  await db
    .update(users)
    .set({
      passwordHash: await hasher.hashPassword(newPassword),
      mustChangePassword: false,
      sessionVersion: sql`${users.sessionVersion} + 1`,
      updatedAt: clock.now(),
    })
    .where(eq(users.id, user.id))
  return { ok: true }
}

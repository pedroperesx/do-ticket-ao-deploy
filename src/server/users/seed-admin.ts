import { eq } from 'drizzle-orm'
import { fieldErrors, seedAdminSchema, type FieldErrors } from '@/lib/validation'
import { argon2Hasher, type PasswordHasher } from '../auth/password'
import { users } from '../db/schema'
import type { Db } from '../db/types'

export const SEED_VARIABLES = ['ADMIN_EMAIL', 'ADMIN_NAME', 'ADMIN_PASSWORD'] as const

export type SeedAdminResult =
  | { status: 'created'; email: string }
  | { status: 'exists'; email: string }
  | { status: 'invalid'; errors: FieldErrors }

type SeedEnv = Partial<Record<(typeof SEED_VARIABLES)[number], string | undefined>>

/** Cria o primeiro admin, com troca de senha obrigatória, se o e-mail ainda não existir (RF-13). */
export async function seedAdmin(
  db: Db,
  env: SeedEnv,
  hasher: PasswordHasher = argon2Hasher,
): Promise<SeedAdminResult> {
  const missing = SEED_VARIABLES.filter((name) => !env[name] || env[name]?.trim() === '')
  if (missing.length > 0) {
    return {
      status: 'invalid',
      errors: Object.fromEntries(missing.map((name) => [name, `Defina ${name}.`])),
    }
  }

  const parsed = seedAdminSchema.safeParse(env)
  if (!parsed.success) return { status: 'invalid', errors: fieldErrors(parsed.error) }
  const { ADMIN_EMAIL: email, ADMIN_NAME: name, ADMIN_PASSWORD: password } = parsed.data

  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1)
  if (existing) return { status: 'exists', email }

  const inserted = await db
    .insert(users)
    .values({
      name,
      email,
      role: 'admin',
      passwordHash: await hasher.hashPassword(password),
      mustChangePassword: true,
    })
    .onConflictDoNothing({ target: users.email })
    .returning({ id: users.id })
  return inserted.length > 0 ? { status: 'created', email } : { status: 'exists', email }
}

export function describeSeedResult(result: SeedAdminResult): string {
  switch (result.status) {
    case 'created':
      return `Administrador criado: ${result.email}`
    case 'exists':
      return 'Já existe usuário com este e-mail; nada foi alterado.'
    case 'invalid':
      return Object.values(result.errors).join(' ')
  }
}

import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { eq } from 'drizzle-orm'
import { hashPassword } from '@/server/auth/password'
import * as schema from '@/server/db/schema'
import { migrationsFolder } from '@/server/db/migrate'
import type { Db } from '@/server/db/types'

export type TestDb = { db: Db; client: PGlite; close: () => Promise<void> }

/** Senha padrão dos usuários de teste. */
export const TEST_PASSWORD = 'senha-correta-123'

/** PGlite em memória com as migrações de `drizzle/` aplicadas. */
export async function createTestDb(): Promise<TestDb> {
  const client = new PGlite()
  const pgliteDb = drizzle({ client, schema })
  await migrate(pgliteDb, { migrationsFolder: migrationsFolder() })
  return { db: pgliteDb as unknown as Db, client, close: () => client.close() }
}

const hashCache = new Map<string, Promise<string>>()

/** Hash real gerado uma vez por senha em cada suíte (argon2 é caro de propósito). */
export function cachedHash(password: string): Promise<string> {
  let cached = hashCache.get(password)
  if (!cached) {
    cached = hashPassword(password)
    hashCache.set(password, cached)
  }
  return cached
}

let sequence = 0

export type InsertUserOverrides = Partial<Omit<schema.NewUserRow, 'passwordHash'>> & {
  password?: string
}

export async function insertUser(db: Db, overrides: InsertUserOverrides = {}): Promise<schema.UserRow> {
  sequence += 1
  const { password = TEST_PASSWORD, ...rest } = overrides
  const [row] = await db
    .insert(schema.users)
    .values({
      name: `Pessoa ${sequence}`,
      email: `pessoa${sequence}@exemplo.com`,
      role: 'member',
      mustChangePassword: false,
      ...rest,
      passwordHash: await cachedHash(password),
    })
    .returning()
  if (!row) throw new Error('insertUser não devolveu linha')
  return row
}

export async function findUser(db: Db, id: string): Promise<schema.UserRow | undefined> {
  const [row] = await db.select().from(schema.users).where(eq(schema.users.id, id))
  return row
}

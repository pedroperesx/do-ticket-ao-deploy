import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import * as schema from '@/server/db/schema'
import { migrationsFolder } from '@/server/db/migrate'
import type { Db } from '@/server/db/types'

export type TestDb = { db: Db; client: PGlite; close: () => Promise<void> }

/** PGlite em memória com as migrações de `drizzle/` aplicadas. */
export async function createTestDb(): Promise<TestDb> {
  const client = new PGlite()
  const pgliteDb = drizzle({ client, schema })
  await migrate(pgliteDb, { migrationsFolder: migrationsFolder() })
  return { db: pgliteDb as unknown as Db, client, close: () => client.close() }
}

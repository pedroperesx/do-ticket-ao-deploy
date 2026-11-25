import path from 'node:path'
import type { PgliteDatabase } from 'drizzle-orm/pglite'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import type { Db, DbDriver, Schema } from './types'

export function migrationsFolder(): string {
  return path.join(process.cwd(), 'drizzle')
}

/** Aplica as migrações pendentes de `drizzle/` com o migrator do driver em uso. */
export async function runMigrations(db: Db, driver: DbDriver): Promise<void> {
  const config = { migrationsFolder: migrationsFolder() }
  if (driver === 'pglite') {
    const { migrate } = await import('drizzle-orm/pglite/migrator')
    await migrate(db as unknown as PgliteDatabase<Schema>, config)
    return
  }
  const { migrate } = await import('drizzle-orm/postgres-js/migrator')
  await migrate(db as unknown as PostgresJsDatabase<Schema>, config)
}

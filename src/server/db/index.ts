import 'server-only'
import { mkdirSync } from 'node:fs'
import { loadEnv } from '../env'
import * as schema from './schema'
import type { Db, DbDriver } from './types'

export type { Db, DbDriver } from './types'

export type DatabaseHandle = { db: Db; driver: DbDriver }

const globalForDb = globalThis as typeof globalThis & { __appDatabase?: Promise<DatabaseHandle> }

async function connect(): Promise<DatabaseHandle> {
  const env = loadEnv()
  if (env.databaseUrl) {
    const { drizzle } = await import('drizzle-orm/postgres-js')
    const { default: postgres } = await import('postgres')
    const client = postgres(env.databaseUrl, { max: 10 })
    return { db: drizzle({ client, schema }) as unknown as Db, driver: 'postgres' }
  }
  // Fora de produção e sem DATABASE_URL: PGlite persistido em disco (loadEnv já recusou produção).
  const { PGlite } = await import('@electric-sql/pglite')
  const { drizzle } = await import('drizzle-orm/pglite')
  mkdirSync(env.pgliteDataDir, { recursive: true })
  const client = new PGlite(env.pgliteDataDir)
  return { db: drizzle({ client, schema }) as unknown as Db, driver: 'pglite' }
}

/** Conexão única por processo, escolhida pelo ambiente. */
export function getDatabase(): Promise<DatabaseHandle> {
  globalForDb.__appDatabase ??= connect()
  return globalForDb.__appDatabase
}

export async function getDb(): Promise<Db> {
  return (await getDatabase()).db
}

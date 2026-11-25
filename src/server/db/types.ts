import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import type * as schema from './schema'

export type Schema = typeof schema

/** Banco comum aos dois drivers (PGlite em dev/testes, postgres-js em produção). */
export type Db = PgDatabase<PgQueryResultHKT, Schema>

export type DbDriver = 'pglite' | 'postgres'

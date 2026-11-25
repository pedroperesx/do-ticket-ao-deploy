import type { AppEnv } from './env'
import { loadEnv } from './env'
import type { Db, DbDriver } from './db/types'
import type { SeedAdminResult } from './users/seed-admin'

type EnvSource = Record<string, string | undefined>

export type StartupDeps = {
  env: EnvSource
  connect: (env: AppEnv) => Promise<{ db: Db; driver: DbDriver }>
  runMigrations: (db: Db, driver: DbDriver) => Promise<void>
  seedAdmin: (db: Db, env: EnvSource) => Promise<SeedAdminResult>
  log: (message: string) => void
}

export type StartupResult = { status: 'skipped' } | { status: 'ready'; seed: SeedAdminResult['status'] | 'not-configured' }

const ADMIN_VARS = ['ADMIN_EMAIL', 'ADMIN_NAME', 'ADMIN_PASSWORD'] as const

async function defaultDeps(): Promise<Omit<StartupDeps, 'env'>> {
  const [{ getDatabase }, { runMigrations }, { seedAdmin }] = await Promise.all([
    import('./db'),
    import('./db/migrate'),
    import('./users/seed-admin'),
  ])
  return {
    connect: () => getDatabase(),
    runMigrations,
    seedAdmin: (db, env) => seedAdmin(db, env),
    log: (message) => console.log(message),
  }
}

/**
 * Inicialização do servidor (RNF-7): valida o ambiente (falha em produção sem DATABASE_URL ou
 * AUTH_SECRET), aplica as migrações pendentes e, se as três ADMIN_* existirem, roda o seed
 * idempotente do primeiro admin. Não faz nada durante o `next build`.
 */
export async function runStartup(overrides: Partial<StartupDeps> = {}): Promise<StartupResult> {
  const env = overrides.env ?? process.env
  if (env.NEXT_PHASE === 'phase-production-build') return { status: 'skipped' }

  const appEnv = loadEnv(env)
  const deps = { ...(await defaultDeps()), ...overrides, env }

  const { db, driver } = await deps.connect(appEnv)
  await deps.runMigrations(db, driver)
  deps.log(`Migrações aplicadas (${driver}).`)

  if (!ADMIN_VARS.every((name) => env[name] && env[name]?.trim() !== '')) {
    return { status: 'ready', seed: 'not-configured' }
  }

  const result = await deps.seedAdmin(db, env)
  if (result.status === 'created') deps.log('Administrador criado.')
  else if (result.status === 'exists') deps.log('Administrador inicial já existe; nada foi alterado.')
  else deps.log(`Seed do administrador ignorado: ${Object.keys(result.errors).join(', ')} inválido(s).`)
  return { status: 'ready', seed: result.status }
}

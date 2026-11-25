import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { describe, expect, it, vi } from 'vitest'
import * as schema from '@/server/db/schema'
import { runMigrations } from '@/server/db/migrate'
import type { Db } from '@/server/db/types'
import type { AppEnv } from '@/server/env'
import { runStartup } from '@/server/startup'

const fakeDb = {} as Db

const deps = () => ({
  connect: vi.fn(async () => ({ db: fakeDb, driver: 'postgres' as const })),
  runMigrations: vi.fn(async () => undefined),
  seedAdmin: vi.fn(async () => ({ status: 'created' as const, email: 'admin@exemplo.com' })),
  log: vi.fn(),
})

const ADMIN = { ADMIN_EMAIL: 'admin@exemplo.com', ADMIN_NAME: 'Admin', ADMIN_PASSWORD: 'senha-provisoria-123' }

describe('runStartup', () => {
  it('produção sem DATABASE_URL lança e não chama runMigrations', async () => {
    const d = deps()
    await expect(runStartup({ ...d, env: { NODE_ENV: 'production', AUTH_SECRET: 'x' } })).rejects.toThrow(
      /DATABASE_URL/,
    )
    expect(d.connect).not.toHaveBeenCalled()
    expect(d.runMigrations).not.toHaveBeenCalled()
  })

  it('produção sem AUTH_SECRET lança', async () => {
    const d = deps()
    await expect(
      runStartup({ ...d, env: { NODE_ENV: 'production', DATABASE_URL: 'postgres://u:p@h/db' } }),
    ).rejects.toThrow(/AUTH_SECRET/)
    expect(d.runMigrations).not.toHaveBeenCalled()
  })

  it('desenvolvimento sem DATABASE_URL usa PGlite e aplica migrações', async () => {
    const client = new PGlite()
    let received: AppEnv | undefined
    try {
      const result = await runStartup({
        env: { NODE_ENV: 'development' },
        connect: async (env) => {
          received = env
          return { db: drizzle({ client, schema }) as unknown as Db, driver: 'pglite' }
        },
        runMigrations,
        log: () => undefined,
      })
      expect(result).toEqual({ status: 'ready', seed: 'not-configured' })
      expect(received?.databaseUrl).toBeUndefined()
      const tables = await client.query<{ table_name: string }>(
        `select table_name from information_schema.tables where table_schema = 'public'`,
      )
      expect(tables.rows.map((row) => row.table_name)).toEqual(expect.arrayContaining(['users', 'login_attempts']))
    } finally {
      await client.close()
    }
  })

  it('seed só roda com as três ADMIN_* definidas', async () => {
    const partial = deps()
    await runStartup({ ...partial, env: { NODE_ENV: 'development', ADMIN_EMAIL: ADMIN.ADMIN_EMAIL, ADMIN_NAME: 'A' } })
    expect(partial.seedAdmin).not.toHaveBeenCalled()

    const full = deps()
    const result = await runStartup({ ...full, env: { NODE_ENV: 'development', ...ADMIN } })
    expect(full.seedAdmin).toHaveBeenCalledTimes(1)
    expect(result).toEqual({ status: 'ready', seed: 'created' })
    const logged = full.log.mock.calls.flat().join('\n')
    expect(logged).toContain('Administrador criado.')
    expect(logged).not.toContain(ADMIN.ADMIN_PASSWORD)
  })

  it('fase de build não executa nada', async () => {
    const d = deps()
    const result = await runStartup({ ...d, env: { NODE_ENV: 'production', NEXT_PHASE: 'phase-production-build' } })
    expect(result).toEqual({ status: 'skipped' })
    expect(d.connect).not.toHaveBeenCalled()
    expect(d.runMigrations).not.toHaveBeenCalled()
    expect(d.seedAdmin).not.toHaveBeenCalled()
  })
})

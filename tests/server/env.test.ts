import { describe, expect, it } from 'vitest'
import { loadEnv } from '@/server/env'

const DB_URL = 'postgres://app:segredo-db@db.exemplo.interno:5432/app'
const SECRET = 'segredo-auth-super-secreto'

describe('loadEnv', () => {
  it('produção sem DATABASE_URL lança erro citando DATABASE_URL', () => {
    expect(() => loadEnv({ NODE_ENV: 'production', AUTH_SECRET: SECRET })).toThrow(/DATABASE_URL/)
  })

  it('produção sem AUTH_SECRET lança erro citando AUTH_SECRET', () => {
    expect(() => loadEnv({ NODE_ENV: 'production', DATABASE_URL: DB_URL })).toThrow(/AUTH_SECRET/)
  })

  it('produção com as duas variáveis devolve a configuração sem PGlite', () => {
    const env = loadEnv({ NODE_ENV: 'production', DATABASE_URL: DB_URL, AUTH_SECRET: SECRET })
    expect(env).toMatchObject({ nodeEnv: 'production', databaseUrl: DB_URL, authSecret: SECRET })
  })

  it('desenvolvimento sem DATABASE_URL devolve databaseUrl indefinido (usa PGlite)', () => {
    const env = loadEnv({ NODE_ENV: 'development' })
    expect(env.databaseUrl).toBeUndefined()
    expect(env.pgliteDataDir).toBe('.data/pglite')
  })

  it('a mensagem de erro não contém valores de outras variáveis', () => {
    let message = ''
    try {
      loadEnv({ NODE_ENV: 'production', DATABASE_URL: DB_URL })
    } catch (error) {
      message = (error as Error).message
    }
    expect(message).toContain('AUTH_SECRET')
    expect(message).not.toContain(DB_URL)
    expect(message).not.toContain('segredo-db')
  })
})

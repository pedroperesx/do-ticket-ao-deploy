import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { authorizeCredentials } from '@/server/auth/authorize'
import { InvalidCredentialsError, LockedOutError } from '@/server/auth/errors'
import { createFakeClock } from '../../helpers/fake-clock'
import { createTestDb, insertUser, TEST_PASSWORD, type TestDb } from '../../helpers/test-db'

describe('authorizeCredentials', () => {
  let testDb: TestDb
  const clock = createFakeClock()

  beforeAll(async () => {
    testDb = await createTestDb()
  })

  afterAll(async () => {
    await testDb.close()
  })

  const authorize = (raw: Record<string, unknown>) =>
    authorizeCredentials(raw, { db: testDb.db, clock })

  const codeOf = async (raw: Record<string, unknown>) => {
    try {
      await authorize(raw)
      return 'ok'
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidCredentialsError)
      return (error as InvalidCredentialsError).code
    }
  }

  it('credenciais válidas devolvem User sem senha nem hash', async () => {
    const user = await insertUser(testDb.db, { role: 'admin' })
    const result = await authorize({ email: user.email, password: TEST_PASSWORD })
    expect(result).toEqual({
      id: user.id,
      role: 'admin',
      sessionVersion: 1,
      mustChangePassword: false,
      loginAt: clock.now().getTime(),
    })
    const serialized = JSON.stringify(result)
    expect(serialized).not.toContain(TEST_PASSWORD)
    expect(serialized).not.toContain('$argon2id$')
  })

  it('senha errada, e-mail inexistente e inativo lançam InvalidCredentialsError com o mesmo code', async () => {
    const active = await insertUser(testDb.db)
    const inactive = await insertUser(testDb.db, { active: false })
    const codes = [
      await codeOf({ email: active.email, password: 'senha-errada-000' }),
      await codeOf({ email: 'ninguem@exemplo.com', password: TEST_PASSWORD }),
      await codeOf({ email: inactive.email, password: TEST_PASSWORD }),
    ]
    expect(codes).toEqual(['invalid_credentials', 'invalid_credentials', 'invalid_credentials'])
  })

  it("bloqueado lança LockedOutError com code 'locked'", async () => {
    const user = await insertUser(testDb.db)
    for (let i = 0; i < 5; i += 1) {
      await expect(authorize({ email: user.email, password: 'errada-errada' })).rejects.toThrow(
        InvalidCredentialsError,
      )
    }
    const error = await authorize({ email: user.email, password: TEST_PASSWORD }).catch(
      (e: unknown) => e,
    )
    expect(error).toBeInstanceOf(LockedOutError)
    expect((error as LockedOutError).code).toBe('locked')
  })

  it('entrada que não passa no loginSchema lança InvalidCredentialsError', async () => {
    expect(await codeOf({ email: 'nao-e-email', password: TEST_PASSWORD })).toBe(
      'invalid_credentials',
    )
    expect(await codeOf({ email: 'a@exemplo.com', password: 'x'.repeat(129) })).toBe(
      'invalid_credentials',
    )
    expect(await codeOf({})).toBe('invalid_credentials')
  })
})

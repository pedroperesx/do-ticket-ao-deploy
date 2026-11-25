import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { authenticate } from '@/server/auth/auth-service'
import { argon2Hasher, type PasswordHasher } from '@/server/auth/password'
import { loginAttempts } from '@/server/db/schema'
import { createFakeClock, MINUTE, type FakeClock } from '../../helpers/fake-clock'
import { createTestDb, insertUser, TEST_PASSWORD, type TestDb } from '../../helpers/test-db'

const WRONG = 'senha-errada-999'

describe('authenticate', () => {
  let testDb: TestDb
  let clock: FakeClock

  beforeAll(async () => {
    testDb = await createTestDb()
  })

  afterAll(async () => {
    await testDb.close()
  })

  beforeEach(() => {
    clock = createFakeClock()
  })

  const login = (email: string, password: string, hasher?: PasswordHasher) =>
    authenticate({ db: testDb.db, clock, hasher }, { email, password })

  const attemptsOf = async (email: string) => {
    const [row] = await testDb.db.select().from(loginAttempts).where(eq(loginAttempts.email, email))
    return row
  }

  const failTimes = async (email: string, times: number) => {
    for (let i = 0; i < times; i += 1) await login(email, WRONG)
  }

  it('login correto devolve id, perfil, sessionVersion, mustChangePassword e loginAt = agora', async () => {
    const user = await insertUser(testDb.db, { role: 'admin', mustChangePassword: true })
    const result = await login(user.email, TEST_PASSWORD)
    expect(result).toEqual({
      ok: true,
      user: {
        id: user.id,
        name: user.name,
        role: 'admin',
        sessionVersion: 1,
        mustChangePassword: true,
      },
      loginAt: clock.now().getTime(),
    })
  })

  it('e-mail com maiúsculas e espaços encontra o usuário', async () => {
    const user = await insertUser(testDb.db)
    const result = await login(`  ${user.email.toUpperCase()}  `, TEST_PASSWORD)
    expect(result.ok).toBe(true)
  })

  it('senha errada, e-mail inexistente e usuário inativo devolvem o mesmo resultado { ok: false, reason: \'invalid_credentials\' }', async () => {
    const active = await insertUser(testDb.db)
    const inactive = await insertUser(testDb.db, { active: false })
    const expected = { ok: false, reason: 'invalid_credentials' }
    expect(await login(active.email, WRONG)).toEqual(expected)
    expect(await login('ninguem@exemplo.com', TEST_PASSWORD)).toEqual(expected)
    expect(await login(inactive.email, TEST_PASSWORD)).toEqual(expected)
  })

  it('e-mail inexistente executa verificação de hash', async () => {
    const hasher: PasswordHasher = {
      ...argon2Hasher,
      verifyAgainstDummy: vi.fn(argon2Hasher.verifyAgainstDummy),
      verifyPassword: vi.fn(argon2Hasher.verifyPassword),
    }
    await login('fantasma@exemplo.com', TEST_PASSWORD, hasher)
    expect(hasher.verifyAgainstDummy).toHaveBeenCalledTimes(1)
    expect(hasher.verifyPassword).not.toHaveBeenCalled()
  })

  it('a 5ª falha consecutiva grava locked_until = agora + 15 min e ainda devolve invalid_credentials', async () => {
    const user = await insertUser(testDb.db)
    await failTimes(user.email, 4)
    expect((await attemptsOf(user.email))?.lockedUntil).toBeNull()
    const fifth = await login(user.email, WRONG)
    expect(fifth).toEqual({ ok: false, reason: 'invalid_credentials' })
    const row = await attemptsOf(user.email)
    expect(row?.failedCount).toBe(5)
    expect(row?.lockedUntil?.getTime()).toBe(clock.now().getTime() + 15 * MINUTE)
  })

  it('durante o bloqueio, a senha correta devolve locked', async () => {
    const user = await insertUser(testDb.db)
    await failTimes(user.email, 5)
    clock.advance(14 * MINUTE)
    expect(await login(user.email, TEST_PASSWORD)).toEqual({ ok: false, reason: 'locked' })
  })

  it('tentativas durante o bloqueio não alteram locked_until nem failed_count', async () => {
    const user = await insertUser(testDb.db)
    await failTimes(user.email, 5)
    const before = await attemptsOf(user.email)
    clock.advance(5 * MINUTE)
    await failTimes(user.email, 3)
    await login(user.email, TEST_PASSWORD)
    const after = await attemptsOf(user.email)
    expect(after?.failedCount).toBe(before?.failedCount)
    expect(after?.lockedUntil?.getTime()).toBe(before?.lockedUntil?.getTime())
  })

  it('após 15 min o login correto funciona e o registro é apagado', async () => {
    const user = await insertUser(testDb.db)
    await failTimes(user.email, 5)
    clock.advance(15 * MINUTE)
    expect((await login(user.email, TEST_PASSWORD)).ok).toBe(true)
    expect(await attemptsOf(user.email)).toBeUndefined()
  })

  it('após o bloqueio expirar, uma falha recomeça a contagem em 1', async () => {
    const user = await insertUser(testDb.db)
    await failTimes(user.email, 5)
    clock.advance(15 * MINUTE + 1)
    expect(await login(user.email, WRONG)).toEqual({ ok: false, reason: 'invalid_credentials' })
    const row = await attemptsOf(user.email)
    expect(row?.failedCount).toBe(1)
    expect(row?.lockedUntil).toBeNull()
  })

  it('sucesso antes da 5ª falha zera o contador', async () => {
    const user = await insertUser(testDb.db)
    await failTimes(user.email, 4)
    expect((await login(user.email, TEST_PASSWORD)).ok).toBe(true)
    await failTimes(user.email, 4)
    const row = await attemptsOf(user.email)
    expect(row?.failedCount).toBe(4)
    expect(row?.lockedUntil).toBeNull()
    expect((await login(user.email, TEST_PASSWORD)).ok).toBe(true)
  })

  it('e-mail inexistente bloqueia na 5ª falha e devolve locked na 6ª, igual a e-mail existente', async () => {
    const existing = await insertUser(testDb.db)
    const missing = 'nao-existe@exemplo.com'
    for (const email of [existing.email, missing]) {
      await failTimes(email, 4)
      expect(await login(email, WRONG)).toEqual({ ok: false, reason: 'invalid_credentials' })
      expect(await login(email, WRONG)).toEqual({ ok: false, reason: 'locked' })
    }
  })

  it('usuário inativo com senha correta conta como falha', async () => {
    const user = await insertUser(testDb.db, { active: false })
    expect(await login(user.email, TEST_PASSWORD)).toEqual({
      ok: false,
      reason: 'invalid_credentials',
    })
    expect((await attemptsOf(user.email))?.failedCount).toBe(1)
  })
  it('tentativas simultâneas não verificam mais senhas do que o limite de tentativas', async () => {
    const user = await insertUser(testDb.db)
    const hasher: PasswordHasher = {
      ...argon2Hasher,
      verifyAgainstDummy: vi.fn(argon2Hasher.verifyAgainstDummy),
      verifyPassword: vi.fn(argon2Hasher.verifyPassword),
    }
    const results = await Promise.all(
      Array.from({ length: 12 }, () => login(user.email, WRONG, hasher)),
    )
    expect(vi.mocked(hasher.verifyPassword).mock.calls.length).toBeLessThanOrEqual(5)
    expect(results.filter((r) => !r.ok && r.reason === 'locked')).toHaveLength(7)
    expect(await login(user.email, TEST_PASSWORD)).toEqual({ ok: false, reason: 'locked' })
  })

  it('tentativas simultâneas além do limite não prolongam o bloqueio', async () => {
    const user = await insertUser(testDb.db)
    await Promise.all(Array.from({ length: 8 }, () => login(user.email, WRONG)))
    const row = await attemptsOf(user.email)
    expect(row?.lockedUntil?.getTime()).toBe(clock.now().getTime() + 15 * MINUTE)
    expect(row?.failedCount).toBe(5)
  })

  it('tentativas esgotadas sem bloqueio gravado expiram após 15 min', async () => {
    const user = await insertUser(testDb.db)
    await testDb.db
      .insert(loginAttempts)
      .values({ email: user.email, failedCount: 5, lastFailedAt: clock.now() })
    expect(await login(user.email, TEST_PASSWORD)).toEqual({ ok: false, reason: 'locked' })
    clock.advance(15 * MINUTE)
    expect((await login(user.email, TEST_PASSWORD)).ok).toBe(true)
  })
})

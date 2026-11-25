import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { authenticate } from '@/server/auth/auth-service'
import { verifyPassword } from '@/server/auth/password'
import { changePassword } from '@/server/users/password-change-service'
import { createFakeClock } from '../../helpers/fake-clock'
import { createTestDb, findUser, insertUser, TEST_PASSWORD, type TestDb } from '../../helpers/test-db'

const clock = createFakeClock('2026-04-01T10:00:00.000Z')
const NEW_PASSWORD = 'nova-senha-bem-longa'

describe('troca de senha', () => {
  let testDb: TestDb

  beforeAll(async () => {
    testDb = await createTestDb()
  })

  afterAll(async () => {
    await testDb.close()
  })

  const change = (userId: string, overrides: Record<string, string> = {}) =>
    changePassword(testDb.db, clock, {
      userId,
      currentPassword: TEST_PASSWORD,
      newPassword: NEW_PASSWORD,
      confirmPassword: NEW_PASSWORD,
      ...overrides,
    })

  const expectUnchanged = async (id: string, before: Awaited<ReturnType<typeof findUser>>) => {
    const after = await findUser(testDb.db, id)
    expect(after?.passwordHash).toBe(before?.passwordHash)
    expect(after?.sessionVersion).toBe(before?.sessionVersion)
    expect(after?.mustChangePassword).toBe(before?.mustChangePassword)
  }

  it('troca válida grava novo hash, limpa must_change_password e incrementa session_version', async () => {
    const user = await insertUser(testDb.db, { mustChangePassword: true })
    expect(await change(user.id)).toEqual({ ok: true })
    const row = await findUser(testDb.db, user.id)
    expect(row?.passwordHash).not.toBe(user.passwordHash)
    expect(row?.passwordHash.startsWith('$argon2id$')).toBe(true)
    expect(await verifyPassword(row?.passwordHash ?? '', NEW_PASSWORD)).toBe(true)
    expect(row).toMatchObject({ mustChangePassword: false, sessionVersion: 2 })
    expect(row?.updatedAt.toISOString()).toBe(clock.now().toISOString())
  })

  it('senha atual errada é recusada e nada muda', async () => {
    const user = await insertUser(testDb.db, { mustChangePassword: true })
    expect(await change(user.id, { currentPassword: 'senha-atual-errada' })).toEqual({
      ok: false,
      fieldErrors: { currentPassword: 'Senha atual incorreta.' },
    })
    await expectUnchanged(user.id, user)
  })

  it('nova senha fora da política (11 caracteres) é recusada', async () => {
    const user = await insertUser(testDb.db)
    const short = 'a'.repeat(11)
    expect(await change(user.id, { newPassword: short, confirmPassword: short })).toEqual({
      ok: false,
      fieldErrors: { newPassword: 'A senha deve ter entre 12 e 128 caracteres.' },
    })
    await expectUnchanged(user.id, user)
  })

  it('nova igual à atual é recusada', async () => {
    const user = await insertUser(testDb.db)
    expect(await change(user.id, { newPassword: TEST_PASSWORD, confirmPassword: TEST_PASSWORD })).toEqual({
      ok: false,
      fieldErrors: { newPassword: 'A nova senha deve ser diferente da atual.' },
    })
    await expectUnchanged(user.id, user)
  })

  it('confirmação diferente é recusada', async () => {
    const user = await insertUser(testDb.db)
    expect(await change(user.id, { confirmPassword: 'outra-coisa-longa' })).toEqual({
      ok: false,
      fieldErrors: { confirmPassword: 'A confirmação não confere com a nova senha.' },
    })
    await expectUnchanged(user.id, user)
  })

  it('nova igual ao e-mail é recusada', async () => {
    const user = await insertUser(testDb.db, { email: 'email-longo-o-bastante@exemplo.com' })
    const asEmail = 'Email-Longo-O-Bastante@exemplo.com'
    expect(await change(user.id, { newPassword: asEmail, confirmPassword: asEmail })).toEqual({
      ok: false,
      fieldErrors: { newPassword: 'A senha não pode ser igual ao e-mail.' },
    })
    await expectUnchanged(user.id, user)
  })

  it('após a troca, a senha antiga não autentica e a nova autentica', async () => {
    const user = await insertUser(testDb.db)
    await change(user.id)
    const deps = { db: testDb.db, clock }
    expect((await authenticate(deps, { email: user.email, password: TEST_PASSWORD })).ok).toBe(false)
    expect((await authenticate(deps, { email: user.email, password: NEW_PASSWORD })).ok).toBe(true)
  })
})

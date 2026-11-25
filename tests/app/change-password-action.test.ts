import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { changePasswordAction } from '@/app/trocar-senha/actions'
import { requireUser } from '@/server/auth/guards'
import {
  authModule,
  captureError,
  dbState,
  RedirectError,
  signInAs,
} from '../helpers/next-mocks'
import { createTestDb, findUser, insertUser, TEST_PASSWORD, type TestDb } from '../helpers/test-db'

vi.mock('next/navigation', async () => (await import('../helpers/next-mocks')).navigationModule)
vi.mock('@/auth', async () => (await import('../helpers/next-mocks')).authModule)
vi.mock('@/server/db', async () => (await import('../helpers/next-mocks')).dbModule)

const NEW_PASSWORD = 'nova-senha-muito-boa'

const form = (values: Record<string, string>) => {
  const data = new FormData()
  for (const [key, value] of Object.entries(values)) data.set(key, value)
  return data
}

const validForm = () =>
  form({ currentPassword: TEST_PASSWORD, newPassword: NEW_PASSWORD, confirmPassword: NEW_PASSWORD })

describe('changePasswordAction', () => {
  let testDb: TestDb

  beforeAll(async () => {
    testDb = await createTestDb()
    dbState.db = testDb.db
  })

  afterAll(async () => {
    await testDb.close()
  })

  beforeEach(() => {
    authModule.signOut.mockClear()
  })

  it('sem sessão é redirecionado para /login e nada muda', async () => {
    const user = await insertUser(testDb.db, { mustChangePassword: true })
    signInAs(null)
    const error = await captureError(() => changePasswordAction({}, validForm()))
    expect((error as RedirectError).url).toBe('/login')
    expect((await findUser(testDb.db, user.id))?.passwordHash).toBe(user.passwordHash)
    expect(authModule.signOut).not.toHaveBeenCalled()
  })

  it('erro de validação devolve fieldErrors e não chama signOut', async () => {
    const user = await insertUser(testDb.db, { mustChangePassword: true })
    signInAs(user)
    const state = await changePasswordAction(
      {},
      form({ currentPassword: TEST_PASSWORD, newPassword: NEW_PASSWORD, confirmPassword: 'diferente-demais' }),
    )
    expect(state).toEqual({
      fieldErrors: { confirmPassword: 'A confirmação não confere com a nova senha.' },
    })
    expect(authModule.signOut).not.toHaveBeenCalled()
  })

  it('troca válida incrementa session_version e chama signOut para /login', async () => {
    const user = await insertUser(testDb.db, { mustChangePassword: true })
    signInAs(user)
    await changePasswordAction({}, validForm())
    expect(await findUser(testDb.db, user.id)).toMatchObject({ sessionVersion: 2, mustChangePassword: false })
    expect(authModule.signOut).toHaveBeenCalledWith({ redirectTo: '/login?senha-alterada=1' })
  })

  it('sessão antiga é recusada por requireUser após a troca', async () => {
    const user = await insertUser(testDb.db)
    signInAs(user)
    await expect(requireUser()).resolves.toMatchObject({ id: user.id })
    await changePasswordAction({}, validForm())
    const error = await captureError(() => requireUser())
    expect((error as RedirectError).url).toBe('/sessao-encerrada')
  })
})

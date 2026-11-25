import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from '@/app/sessao-encerrada/route'
import { users } from '@/server/db/schema'
import { authModule, captureError, dbState, RedirectError, signInAs } from '../helpers/next-mocks'
import { createTestDb, insertUser, type TestDb } from '../helpers/test-db'

vi.mock('next/navigation', async () => (await import('../helpers/next-mocks')).navigationModule)
vi.mock('@/auth', async () => (await import('../helpers/next-mocks')).authModule)
vi.mock('@/server/db', async () => (await import('../helpers/next-mocks')).dbModule)

describe('GET /sessao-encerrada', () => {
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

  it('sessão de usuário desativado é encerrada e vai para /login', async () => {
    const user = await insertUser(testDb.db)
    await testDb.db.update(users).set({ active: false }).where(eq(users.id, user.id))
    signInAs(user)
    await captureError(() => GET())
    expect(authModule.signOut).toHaveBeenCalledWith({ redirectTo: '/login' })
  })

  it('sessão com session_version antiga é encerrada', async () => {
    const user = await insertUser(testDb.db)
    await testDb.db.update(users).set({ sessionVersion: 2 }).where(eq(users.id, user.id))
    signInAs(user)
    await captureError(() => GET())
    expect(authModule.signOut).toHaveBeenCalledTimes(1)
  })

  it('sessão válida não é encerrada (link externo não derruba ninguém)', async () => {
    signInAs(await insertUser(testDb.db, { mustChangePassword: true }))
    const error = await captureError(() => GET())
    expect(authModule.signOut).not.toHaveBeenCalled()
    expect((error as RedirectError).url).toBe('/login')
  })

  it('sem sessão apenas redireciona para /login', async () => {
    signInAs(null)
    const error = await captureError(() => GET())
    expect(authModule.signOut).not.toHaveBeenCalled()
    expect((error as RedirectError).url).toBe('/login')
  })
})

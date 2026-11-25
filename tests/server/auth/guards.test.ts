import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { requireAdmin, requireUser } from '@/server/auth/guards'
import { decideProxyRedirect } from '@/server/auth/proxy-decision'
import { users } from '@/server/db/schema'
import {
  captureError,
  dbState,
  ForbiddenError,
  RedirectError,
  signInAs,
} from '../../helpers/next-mocks'
import { createTestDb, insertUser, type TestDb } from '../../helpers/test-db'

vi.mock('next/navigation', async () => (await import('../../helpers/next-mocks')).navigationModule)
vi.mock('@/auth', async () => (await import('../../helpers/next-mocks')).authModule)
vi.mock('@/server/db', async () => (await import('../../helpers/next-mocks')).dbModule)

describe('guardas de autorização', () => {
  let testDb: TestDb

  beforeAll(async () => {
    testDb = await createTestDb()
    dbState.db = testDb.db
  })

  afterAll(async () => {
    await testDb.close()
  })

  it('requireUser redireciona para /sessao-encerrada quando o usuário foi desativado depois do login', async () => {
    const user = await insertUser(testDb.db)
    signInAs(user)
    await expect(requireUser()).resolves.toMatchObject({ id: user.id })

    await testDb.db.update(users).set({ active: false }).where(eq(users.id, user.id))
    const error = await captureError(() => requireUser())
    expect(error).toBeInstanceOf(RedirectError)
    expect((error as RedirectError).url).toBe('/sessao-encerrada')
  })

  it('requireUser redireciona para /trocar-senha com troca pendente', async () => {
    const user = await insertUser(testDb.db, { mustChangePassword: true })
    signInAs(user)
    const error = await captureError(() => requireUser())
    expect((error as RedirectError).url).toBe('/trocar-senha')
    await expect(requireUser({ allowPendingPasswordChange: true })).resolves.toMatchObject({
      id: user.id,
    })
  })

  it('requireAdmin chama forbidden() para member', async () => {
    const member = await insertUser(testDb.db, { role: 'member' })
    signInAs(member)
    expect(await captureError(() => requireAdmin())).toBeInstanceOf(ForbiddenError)
  })

  it('requireAdmin devolve o admin atual sem password_hash', async () => {
    const admin = await insertUser(testDb.db, { role: 'admin', name: 'Admin Atual' })
    signInAs(admin)
    const current = await requireAdmin()
    expect(current).toEqual({
      id: admin.id,
      name: 'Admin Atual',
      email: admin.email,
      role: 'admin',
      active: true,
      mustChangePassword: false,
      sessionVersion: 1,
    })
    expect(JSON.stringify(current)).not.toContain('$argon2id$')
    expect(current).not.toHaveProperty('passwordHash')
  })

  it('usuário com troca pendente é redirecionado para /trocar-senha ao abrir /painel e /admin/usuarios', async () => {
    const admin = await insertUser(testDb.db, { role: 'admin', mustChangePassword: true })
    signInAs(admin)
    // /painel chama requireUser() e /admin/usuarios chama requireAdmin().
    expect(((await captureError(() => requireUser())) as RedirectError).url).toBe('/trocar-senha')
    expect(((await captureError(() => requireAdmin())) as RedirectError).url).toBe('/trocar-senha')
  })

  it('sessão revogada (desativação ou session_version) não entra em laço de redirecionamento com o proxy', async () => {
    const deactivated = await insertUser(testDb.db)
    const stale = await insertUser(testDb.db)
    await testDb.db.update(users).set({ active: false }).where(eq(users.id, deactivated.id))
    await testDb.db.update(users).set({ sessionVersion: 2 }).where(eq(users.id, stale.id))

    for (const user of [deactivated, stale]) {
      signInAs(user) // o JWT continua válido no cookie: o proxy ainda vê sessão
      const error = (await captureError(() => requireUser())) as RedirectError
      const target = new URL(error.url, 'http://localhost').pathname
      expect(decideProxyRedirect({ pathname: target, hasSession: true })).toBeNull()
    }
  })
})

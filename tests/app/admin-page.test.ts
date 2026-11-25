import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import UsuariosPage from '@/app/admin/usuarios/page'
import { captureError, dbState, ForbiddenError, signInAs } from '../helpers/next-mocks'
import { createTestDb, insertUser, type TestDb } from '../helpers/test-db'

vi.mock('next/navigation', async () => (await import('../helpers/next-mocks')).navigationModule)
vi.mock('next/cache', async () => (await import('../helpers/next-mocks')).cacheModule)
vi.mock('@/auth', async () => (await import('../helpers/next-mocks')).authModule)
vi.mock('@/server/db', async () => (await import('../helpers/next-mocks')).dbModule)

describe('página /admin/usuarios', () => {
  let testDb: TestDb

  beforeAll(async () => {
    testDb = await createTestDb()
    dbState.db = testDb.db
  })

  afterAll(async () => {
    await testDb.close()
  })

  it('a página chama requireAdmin e member recebe forbidden (403)', async () => {
    signInAs(await insertUser(testDb.db, { role: 'member' }))
    expect(await captureError(() => UsuariosPage())).toBeInstanceOf(ForbiddenError)
  })

  it('o HTML renderizado para o admin não contém password_hash nem $argon2id$', async () => {
    const admin = await insertUser(testDb.db, { role: 'admin', name: 'Admin Visível' })
    await insertUser(testDb.db, { name: 'Membro Listado', email: 'listado@exemplo.com' })
    signInAs(admin)
    const html = renderToStaticMarkup(await UsuariosPage())
    expect(html).toContain('Admin Visível')
    expect(html).toContain('listado@exemplo.com')
    expect(html).toContain('Ativo')
    expect(html).toContain('Cadastrar usuário')
    expect(html).not.toContain('password_hash')
    expect(html).not.toContain('passwordHash')
    expect(html).not.toContain('$argon2id$')
  })
})

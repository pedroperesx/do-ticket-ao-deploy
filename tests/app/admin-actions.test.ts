import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createUserAction, deactivateUserAction } from '@/app/admin/usuarios/actions'
import { requireUser } from '@/server/auth/guards'
import { users } from '@/server/db/schema'
import {
  captureError,
  dbState,
  ForbiddenError,
  RedirectError,
  signInAs,
} from '../helpers/next-mocks'
import { createTestDb, findUser, insertUser, type TestDb } from '../helpers/test-db'

vi.mock('next/navigation', async () => (await import('../helpers/next-mocks')).navigationModule)
vi.mock('next/cache', async () => (await import('../helpers/next-mocks')).cacheModule)
vi.mock('@/auth', async () => (await import('../helpers/next-mocks')).authModule)
vi.mock('@/server/db', async () => (await import('../helpers/next-mocks')).dbModule)

const form = (values: Record<string, string>) => {
  const data = new FormData()
  for (const [key, value] of Object.entries(values)) data.set(key, value)
  return data
}

const newUserForm = (email: string) =>
  form({ name: 'Nova Pessoa', email, role: 'member', password: 'provisoria-boa-123' })

describe('ações da administração', () => {
  let testDb: TestDb

  beforeAll(async () => {
    testDb = await createTestDb()
    dbState.db = testDb.db
  })

  afterAll(async () => {
    await testDb.close()
  })

  const countByEmail = async (email: string) =>
    (await testDb.db.select().from(users).where(eq(users.email, email))).length

  it('member chamando createUserAction recebe forbidden e nada é gravado', async () => {
    signInAs(await insertUser(testDb.db, { role: 'member' }))
    expect(await captureError(() => createUserAction({}, newUserForm('via-member@exemplo.com')))).toBeInstanceOf(
      ForbiddenError,
    )
    expect(await countByEmail('via-member@exemplo.com')).toBe(0)
  })

  it('member chamando deactivateUserAction recebe forbidden e o alvo continua ativo', async () => {
    const target = await insertUser(testDb.db)
    signInAs(await insertUser(testDb.db, { role: 'member' }))
    expect(await captureError(() => deactivateUserAction({}, form({ targetId: target.id })))).toBeInstanceOf(
      ForbiddenError,
    )
    expect((await findUser(testDb.db, target.id))?.active).toBe(true)
  })

  it('sem sessão, as duas ações redirecionam para /login', async () => {
    const target = await insertUser(testDb.db)
    signInAs(null)
    const createError = await captureError(() => createUserAction({}, newUserForm('anonimo@exemplo.com')))
    const deactivateError = await captureError(() => deactivateUserAction({}, form({ targetId: target.id })))
    expect((createError as RedirectError).url).toBe('/login')
    expect((deactivateError as RedirectError).url).toBe('/login')
    expect(await countByEmail('anonimo@exemplo.com')).toBe(0)
    expect((await findUser(testDb.db, target.id))?.active).toBe(true)
  })

  it('admin cadastra usuário pela ação', async () => {
    signInAs(await insertUser(testDb.db, { role: 'admin' }))
    expect(await createUserAction({}, newUserForm('cadastrada@exemplo.com'))).toEqual({
      ok: true,
      message: 'Usuário cadastrado.',
    })
    expect(await countByEmail('cadastrada@exemplo.com')).toBe(1)
  })

  it('admin recebe erro claro para e-mail duplicado', async () => {
    signInAs(await insertUser(testDb.db, { role: 'admin' }))
    await createUserAction({}, newUserForm('repetida@exemplo.com'))
    const state = await createUserAction({}, newUserForm('Repetida@Exemplo.com'))
    expect(state.ok).toBe(false)
    expect(state.fieldErrors).toEqual({ email: 'Já existe um usuário com este e-mail.' })
    expect(JSON.stringify(state)).not.toContain('provisoria-boa-123')
  })

  it('admin desativa member e a sessão do member deixa de valer em requireUser', async () => {
    const admin = await insertUser(testDb.db, { role: 'admin' })
    const member = await insertUser(testDb.db)
    signInAs(admin)
    expect(await deactivateUserAction({}, form({ targetId: member.id }))).toEqual({ ok: true })
    signInAs(member)
    expect(((await captureError(() => requireUser())) as RedirectError).url).toBe('/sessao-encerrada')
  })

  it('admin tentando se desativar recebe a mensagem de erro', async () => {
    const admin = await insertUser(testDb.db, { role: 'admin' })
    signInAs(admin)
    expect(await deactivateUserAction({}, form({ targetId: admin.id }))).toEqual({
      ok: false,
      error: 'Você não pode desativar a sua própria conta.',
    })
  })

  it('targetId que não é uuid é recusado pela validação', async () => {
    signInAs(await insertUser(testDb.db, { role: 'admin' }))
    expect(await deactivateUserAction({}, form({ targetId: "1' or '1'='1" }))).toEqual({
      ok: false,
      error: 'Usuário inválido.',
    })
  })
})

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { authenticate } from '@/server/auth/auth-service'
import { verifyPassword } from '@/server/auth/password'
import { users } from '@/server/db/schema'
import { createUser, deactivateUser, listUsers } from '@/server/users/user-service'
import { createFakeClock } from '../../helpers/fake-clock'
import { createTestDb, findUser, insertUser, TEST_PASSWORD, type TestDb } from '../../helpers/test-db'

const clock = createFakeClock('2026-03-10T15:00:00.000Z')

describe('serviço de usuários', () => {
  let testDb: TestDb

  beforeAll(async () => {
    testDb = await createTestDb()
  })

  afterAll(async () => {
    await testDb.close()
  })

  const newUser = (overrides: Record<string, string> = {}) => ({
    name: 'Carlos Lima',
    email: 'carlos@exemplo.com',
    role: 'member',
    password: 'provisoria-segura-1',
    ...overrides,
  })

  it('cadastra usuário ativo, com troca obrigatória e senha em hash argon2id', async () => {
    const result = await createUser(testDb.db, newUser())
    expect(result.ok).toBe(true)
    const row = result.ok ? await findUser(testDb.db, result.id) : undefined
    expect(row).toMatchObject({ name: 'Carlos Lima', email: 'carlos@exemplo.com', role: 'member', active: true, mustChangePassword: true })
    expect(row?.passwordHash.startsWith('$argon2id$v=19$m=19456,t=2,p=1$')).toBe(true)
    expect(await verifyPassword(row?.passwordHash ?? '', 'provisoria-segura-1')).toBe(true)
  })

  it('e-mail duplicado (com outra caixa) é recusado com mensagem clara', async () => {
    await createUser(testDb.db, newUser({ email: 'dup@exemplo.com' }))
    const result = await createUser(testDb.db, newUser({ email: '  DUP@Exemplo.com ' }))
    expect(result).toEqual({ ok: false, fieldErrors: { email: 'Já existe um usuário com este e-mail.' } })
  })

  it('entrada inválida devolve erros por campo e não grava', async () => {
    const before = (await testDb.db.select().from(users)).length
    const result = await createUser(testDb.db, { name: '', email: 'x', role: 'owner', password: 'curta' })
    expect(result).toEqual({
      ok: false,
      fieldErrors: {
        name: 'Informe um nome de 1 a 100 caracteres.',
        email: 'Informe um e-mail válido.',
        role: 'Perfil inválido.',
        password: 'A senha deve ter entre 12 e 128 caracteres.',
      },
    })
    expect((await testDb.db.select().from(users)).length).toBe(before)
  })

  it('listagem traz nome, e-mail, perfil, situação e data, sem nenhum campo de senha', async () => {
    const list = await listUsers(testDb.db)
    expect(list.length).toBeGreaterThan(0)
    for (const item of list) {
      expect(Object.keys(item).sort()).toEqual(['active', 'createdAt', 'email', 'id', 'name', 'role'])
    }
    expect(JSON.stringify(list)).not.toContain('$argon2id$')
  })

  it('desativação grava active=false, deactivated_at e incrementa session_version', async () => {
    const admin = await insertUser(testDb.db, { role: 'admin' })
    const target = await insertUser(testDb.db)
    expect(await deactivateUser(testDb.db, clock, { actorId: admin.id, targetId: target.id })).toEqual({ ok: true })
    const row = await findUser(testDb.db, target.id)
    expect(row).toMatchObject({ active: false, sessionVersion: 2 })
    expect(row?.deactivatedAt?.toISOString()).toBe(clock.now().toISOString())
    expect(row?.updatedAt.toISOString()).toBe(clock.now().toISOString())
  })

  it('usuário desativado não consegue autenticar (invalid_credentials)', async () => {
    const admin = await insertUser(testDb.db, { role: 'admin' })
    const target = await insertUser(testDb.db)
    await deactivateUser(testDb.db, clock, { actorId: admin.id, targetId: target.id })
    expect(await authenticate({ db: testDb.db, clock }, { email: target.email, password: TEST_PASSWORD })).toEqual({
      ok: false,
      reason: 'invalid_credentials',
    })
  })

  it('admin não desativa a si mesmo', async () => {
    const admin = await insertUser(testDb.db, { role: 'admin' })
    expect(await deactivateUser(testDb.db, clock, { actorId: admin.id, targetId: admin.id })).toEqual({
      ok: false,
      error: 'Você não pode desativar a sua própria conta.',
    })
    expect((await findUser(testDb.db, admin.id))?.active).toBe(true)
  })

  it('não desativa o último admin ativo', async () => {
    const isolated = await createTestDb()
    try {
      const first = await insertUser(isolated.db, { role: 'admin' })
      const second = await insertUser(isolated.db, { role: 'admin' })
      expect(await deactivateUser(isolated.db, clock, { actorId: first.id, targetId: second.id })).toEqual({ ok: true })
      expect(await deactivateUser(isolated.db, clock, { actorId: second.id, targetId: first.id })).toEqual({
        ok: false,
        error: 'Não é possível desativar o último administrador ativo.',
      })
      expect((await findUser(isolated.db, first.id))?.active).toBe(true)
      expect(await deactivateUser(isolated.db, clock, { actorId: first.id, targetId: second.id })).toEqual({
        ok: false,
        error: 'Usuário não encontrado ou já desativado.',
      })
    } finally {
      await isolated.close()
    }
  })

  it('não existe operação de exclusão: a linha continua no banco', async () => {
    const admin = await insertUser(testDb.db, { role: 'admin' })
    const target = await insertUser(testDb.db)
    await deactivateUser(testDb.db, clock, { actorId: admin.id, targetId: target.id })
    expect(await findUser(testDb.db, target.id)).toBeDefined()
    const service = await import('@/server/users/user-service')
    expect(Object.keys(service).filter((name) => /delete|remove/i.test(name))).toEqual([])
  })
})

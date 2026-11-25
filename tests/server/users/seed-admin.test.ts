import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { verifyPassword } from '@/server/auth/password'
import { users } from '@/server/db/schema'
import { seedAdmin } from '@/server/users/seed-admin'
import { createTestDb, type TestDb } from '../../helpers/test-db'

const env = {
  ADMIN_EMAIL: ' Admin@Exemplo.com ',
  ADMIN_NAME: 'Administradora',
  ADMIN_PASSWORD: 'senha-provisoria-123',
}

describe('seedAdmin', () => {
  let testDb: TestDb

  beforeAll(async () => {
    testDb = await createTestDb()
  })

  afterAll(async () => {
    await testDb.close()
  })

  const findAdmin = async () =>
    (await testDb.db.select().from(users).where(eq(users.email, 'admin@exemplo.com')))[0]

  it('cria admin com troca obrigatória e hash argon2id', async () => {
    expect(await seedAdmin(testDb.db, env)).toEqual({ status: 'created', email: 'admin@exemplo.com' })
    const admin = await findAdmin()
    expect(admin).toMatchObject({ role: 'admin', name: 'Administradora', active: true, mustChangePassword: true })
    expect(admin?.passwordHash.startsWith('$argon2id$v=19$m=19456,t=2,p=1$')).toBe(true)
    expect(await verifyPassword(admin?.passwordHash ?? '', env.ADMIN_PASSWORD)).toBe(true)
  })

  it('segunda execução com o mesmo e-mail devolve exists e não altera nome, hash nem perfil', async () => {
    const before = await findAdmin()
    const result = await seedAdmin(testDb.db, {
      ADMIN_EMAIL: 'admin@exemplo.com',
      ADMIN_NAME: 'Outro Nome',
      ADMIN_PASSWORD: 'outra-senha-diferente',
    })
    expect(result).toEqual({ status: 'exists', email: 'admin@exemplo.com' })
    const after = await findAdmin()
    expect(after?.name).toBe(before?.name)
    expect(after?.passwordHash).toBe(before?.passwordHash)
    expect(after?.role).toBe('admin')
  })

  it('variáveis ausentes devolvem invalid citando os nomes', async () => {
    const result = await seedAdmin(testDb.db, { ADMIN_EMAIL: 'x@exemplo.com' })
    expect(result.status).toBe('invalid')
    const text = JSON.stringify(result)
    expect(text).toContain('ADMIN_NAME')
    expect(text).toContain('ADMIN_PASSWORD')
    expect(text).not.toContain('ADMIN_EMAIL')
  })

  it('senha do admin fora da política é recusada', async () => {
    const result = await seedAdmin(testDb.db, { ...env, ADMIN_EMAIL: 'curta@exemplo.com', ADMIN_PASSWORD: 'curta' })
    expect(result).toEqual({
      status: 'invalid',
      errors: { ADMIN_PASSWORD: 'A senha deve ter entre 12 e 128 caracteres.' },
    })
    expect((await testDb.db.select().from(users).where(eq(users.email, 'curta@exemplo.com'))).length).toBe(0)
  })
})

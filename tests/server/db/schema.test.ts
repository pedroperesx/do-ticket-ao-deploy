import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { users } from '@/server/db/schema'
import { createTestDb, type TestDb } from '../../helpers/test-db'

const baseUser = {
  name: 'Ana',
  passwordHash: 'hash-ficticio',
  role: 'member' as const,
}

describe('schema do banco', () => {
  let testDb: TestDb

  beforeAll(async () => {
    testDb = await createTestDb()
  })

  afterAll(async () => {
    await testDb.close()
  })

  it('migrações aplicam em banco vazio e criam users e login_attempts', async () => {
    const result = await testDb.client.query<{ table_name: string }>(
      `select table_name from information_schema.tables where table_schema = 'public' order by table_name`,
    )
    const tables = result.rows.map((row) => row.table_name)
    expect(tables).toEqual(expect.arrayContaining(['login_attempts', 'users']))
  })

  it('users.email é único', async () => {
    await testDb.db.insert(users).values({ ...baseUser, email: 'unico@exemplo.com' })
    await expect(
      testDb.db.insert(users).values({ ...baseUser, email: 'unico@exemplo.com' }),
    ).rejects.toThrow()
  })

  it('padrões de users: active=true, must_change_password=true, session_version=1, deactivated_at nulo', async () => {
    const [row] = await testDb.db
      .insert(users)
      .values({ ...baseUser, email: 'padroes@exemplo.com' })
      .returning()
    expect(row).toMatchObject({
      active: true,
      mustChangePassword: true,
      sessionVersion: 1,
      deactivatedAt: null,
    })
    expect(row?.createdAt).toBeInstanceOf(Date)
  })

  it('role só aceita admin ou member', async () => {
    await expect(
      testDb.db.execute(
        sql`insert into users (name, email, password_hash, role) values ('X', 'owner@exemplo.com', 'h', 'owner')`,
      ),
    ).rejects.toThrow()
  })

  it('e-mail fora do formato normalizado é recusado pelo CHECK', async () => {
    await expect(
      testDb.db.insert(users).values({ ...baseUser, email: 'Maiuscula@Exemplo.com' }),
    ).rejects.toThrow()
    await expect(
      testDb.client.query(`insert into login_attempts (email) values (' espaco@exemplo.com')`),
    ).rejects.toThrow()
  })
})

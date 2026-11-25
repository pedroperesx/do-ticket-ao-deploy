import { describe, expect, it } from 'vitest'
import {
  DUMMY_PASSWORD_HASH,
  hashPassword,
  verifyAgainstDummy,
  verifyPassword,
} from '@/server/auth/password'

const PREFIX = '$argon2id$v=19$m=19456,t=2,p=1$'
const PLAIN = 'senha de teste longa'

describe('hash de senha argon2id', () => {
  it('hash começa com $argon2id$v=19$m=19456,t=2,p=1$', async () => {
    expect((await hashPassword(PLAIN)).startsWith(PREFIX)).toBe(true)
  })

  it('hash não contém a senha em texto puro', async () => {
    expect(await hashPassword(PLAIN)).not.toContain(PLAIN)
  })

  it('verifyPassword aceita a senha correta e recusa a errada', async () => {
    const passwordHash = await hashPassword(PLAIN)
    expect(await verifyPassword(passwordHash, PLAIN)).toBe(true)
    expect(await verifyPassword(passwordHash, 'outra senha qualquer')).toBe(false)
  })

  it('dois hashes da mesma senha são diferentes (salt)', async () => {
    expect(await hashPassword(PLAIN)).not.toBe(await hashPassword(PLAIN))
  })

  it('verifyAgainstDummy devolve false e DUMMY_PASSWORD_HASH usa os mesmos parâmetros', async () => {
    expect(await verifyAgainstDummy(PLAIN)).toBe(false)
    expect(DUMMY_PASSWORD_HASH.startsWith(PREFIX)).toBe(true)
  })

  it('verifyPassword com hash malformado devolve false', async () => {
    expect(await verifyPassword('nao-e-um-hash', PLAIN)).toBe(false)
  })
})

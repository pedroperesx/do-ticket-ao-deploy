import { hash, verify } from '@node-rs/argon2'
import { ARGON2_OPTIONS } from '../security-config'

/**
 * Hash argon2id de uma string aleatória descartada, gerado com ARGON2_OPTIONS. Não é segredo:
 * serve só para que um e-mail inexistente custe o mesmo tempo de verificação (RF-2).
 */
export const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$6UGZZ5INV5giVhYK7jTesw$2jNoPee0EoFXMjz5J//b9xrTmQiW76dKa+24xSAVL30'

export function hashPassword(plain: string): Promise<string> {
  return hash(plain, ARGON2_OPTIONS)
}

/** Verifica a senha contra o hash; hash malformado devolve `false` em vez de lançar. */
export async function verifyPassword(passwordHash: string, plain: string): Promise<boolean> {
  try {
    return await verify(passwordHash, plain)
  } catch {
    return false
  }
}

/** Executa uma verificação completa contra o hash fictício e devolve sempre `false`. */
export async function verifyAgainstDummy(plain: string): Promise<false> {
  await verifyPassword(DUMMY_PASSWORD_HASH, plain)
  return false
}

export type PasswordHasher = {
  hashPassword: typeof hashPassword
  verifyPassword: typeof verifyPassword
  verifyAgainstDummy: typeof verifyAgainstDummy
}

export const argon2Hasher: PasswordHasher = { hashPassword, verifyPassword, verifyAgainstDummy }

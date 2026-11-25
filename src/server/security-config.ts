import type { Algorithm, Options } from '@node-rs/argon2'

/** Falhas consecutivas de login, por e-mail, antes do bloqueio temporário (RF-3). */
export const MAX_FAILED_ATTEMPTS = 5

/** Duração do bloqueio temporário após atingir MAX_FAILED_ATTEMPTS (RF-3). */
export const LOCKOUT_DURATION_MS = 15 * 60_000

/** Tempo máximo sem atividade antes de a sessão expirar, em segundos (RF-4). */
export const SESSION_IDLE_SECONDS = 30 * 60

/** Limite absoluto de duração da sessão contado a partir do login (RF-4). */
export const SESSION_ABSOLUTE_MS = 8 * 60 * 60_000

/** Política de senha (RNF-2). */
export const PASSWORD_MIN_LENGTH = 12
export const PASSWORD_MAX_LENGTH = 128

/** Tamanho máximo do nome do usuário (RNF-5). */
export const NAME_MAX_LENGTH = 100

/** Tamanho máximo de um endereço de e-mail (RFC 5321). */
export const EMAIL_MAX_LENGTH = 254

/**
 * `Algorithm` é um `const enum` ambiente, inacessível com `isolatedModules`;
 * o valor 2 corresponde a `Algorithm.Argon2id` nos tipos de `@node-rs/argon2`.
 */
const ARGON2ID = 2 as Algorithm.Argon2id

/** Parâmetros do argon2id: mínimo recomendado pela OWASP (RNF-1). */
export const ARGON2_OPTIONS = {
  algorithm: ARGON2ID,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const satisfies Options

import { describe, expect, it } from 'vitest'
import {
  ARGON2_OPTIONS,
  LOCKOUT_DURATION_MS,
  MAX_FAILED_ATTEMPTS,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  SESSION_ABSOLUTE_MS,
  SESSION_IDLE_SECONDS,
} from '@/server/security-config'

describe('security-config', () => {
  it('constantes têm os valores da descrição', () => {
    expect(MAX_FAILED_ATTEMPTS).toBe(5)
    expect(LOCKOUT_DURATION_MS).toBe(15 * 60 * 1000)
    expect(SESSION_IDLE_SECONDS).toBe(30 * 60)
    expect(SESSION_ABSOLUTE_MS).toBe(8 * 60 * 60 * 1000)
    expect(PASSWORD_MIN_LENGTH).toBe(12)
    expect(PASSWORD_MAX_LENGTH).toBe(128)
    expect(ARGON2_OPTIONS).toEqual({ algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1 })
  })
})

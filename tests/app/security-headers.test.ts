import { describe, expect, it } from 'vitest'
import { securityHeaders } from '@/server/security-headers'

const asRecord = (nodeEnv: string) =>
  Object.fromEntries(securityHeaders(nodeEnv).map(({ key, value }) => [key, value]))

describe('cabeçalhos de segurança', () => {
  it('produção inclui os quatro cabeçalhos com HSTS', () => {
    expect(asRecord('production')).toEqual({
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
    })
  })

  it('desenvolvimento inclui os três sem HSTS', () => {
    const headers = asRecord('development')
    expect(Object.keys(headers)).toHaveLength(3)
    expect(headers).not.toHaveProperty('Strict-Transport-Security')
  })
})

import { describe, expect, it } from 'vitest'
import { decideProxyRedirect } from '@/server/auth/proxy-decision'

describe('decideProxyRedirect', () => {
  it('sem sessão em /painel vai para /login', () => {
    expect(decideProxyRedirect({ pathname: '/painel', hasSession: false })).toBe('/login')
    expect(decideProxyRedirect({ pathname: '/trocar-senha', hasSession: false })).toBe('/login')
  })

  it('sem sessão em /admin/usuarios vai para /login', () => {
    expect(decideProxyRedirect({ pathname: '/admin/usuarios', hasSession: false })).toBe('/login')
    expect(decideProxyRedirect({ pathname: '/administrativo', hasSession: false })).toBeNull()
  })

  it('com sessão em /login vai para /painel', () => {
    expect(decideProxyRedirect({ pathname: '/login', hasSession: true })).toBe('/painel')
    expect(decideProxyRedirect({ pathname: '/painel', hasSession: true })).toBeNull()
  })

  it('/api/health e /api/auth/* nunca redirecionam', () => {
    for (const hasSession of [true, false]) {
      expect(decideProxyRedirect({ pathname: '/api/health', hasSession })).toBeNull()
      expect(decideProxyRedirect({ pathname: '/api/auth/session', hasSession })).toBeNull()
      expect(decideProxyRedirect({ pathname: '/api/auth/callback/credentials', hasSession })).toBeNull()
    }
  })
})

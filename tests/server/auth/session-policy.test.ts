import type { Session } from 'next-auth'
import { describe, expect, it } from 'vitest'
import { authConfig } from '@/auth.config'
import { evaluateSessionTimes, jwtCallback, sessionCallback } from '@/server/auth/session-policy'
import { HOUR, MINUTE } from '../../helpers/fake-clock'

const LOGIN = new Date('2026-01-15T08:00:00.000Z')
const at = (ms: number) => new Date(LOGIN.getTime() + ms)

const user = {
  id: '6f1c2d3e-0000-4000-8000-000000000001',
  role: 'member' as const,
  sessionVersion: 3,
  mustChangePassword: false,
  loginAt: LOGIN.getTime(),
  name: 'Não deve ir para o token',
  email: 'nao-deve@exemplo.com',
}

describe('política de sessão', () => {
  it('sessão com 29 min sem atividade é válida; com 31 min expira por inatividade', () => {
    const times = { loginAt: LOGIN.getTime(), lastActivityAt: LOGIN.getTime() }
    expect(evaluateSessionTimes(times, at(29 * MINUTE))).toBe('ok')
    expect(evaluateSessionTimes(times, at(31 * MINUTE))).toBe('idle')
  })

  it('sessão ativa a cada 10 min expira após 8 h do login', () => {
    let token = jwtCallback({ token: {}, user }, LOGIN)
    for (let elapsed = 10 * MINUTE; elapsed <= 8 * HOUR; elapsed += 10 * MINUTE) {
      expect(token).not.toBeNull()
      token = jwtCallback({ token: token ?? {} }, at(elapsed))
    }
    expect(token).not.toBeNull()
    expect(jwtCallback({ token: token ?? {} }, at(8 * HOUR + 10 * MINUTE))).toBeNull()
    expect(
      evaluateSessionTimes(
        { loginAt: LOGIN.getTime(), lastActivityAt: at(8 * HOUR).getTime() },
        at(8 * HOUR + 1),
      ),
    ).toBe('absolute')
  })

  it('jwtCallback no login grava apenas id, role, sessionVersion, mustChangePassword, loginAt e lastActivityAt', () => {
    const token = jwtCallback(
      { token: { name: 'x', email: 'nao-deve@exemplo.com', picture: null }, user },
      LOGIN,
    )
    expect(token).toEqual({
      sub: user.id,
      id: user.id,
      role: 'member',
      sessionVersion: 3,
      mustChangePassword: false,
      loginAt: LOGIN.getTime(),
      lastActivityAt: LOGIN.getTime(),
    })
    expect(JSON.stringify(token)).not.toContain('nao-deve@exemplo.com')
  })

  it('jwtCallback devolve null para token expirado e renova lastActivityAt para token válido', () => {
    const token = jwtCallback({ token: {}, user }, LOGIN) ?? {}
    const renewed = jwtCallback({ token }, at(20 * MINUTE))
    expect(renewed?.lastActivityAt).toBe(at(20 * MINUTE).getTime())
    expect(renewed?.loginAt).toBe(LOGIN.getTime())
    expect(jwtCallback({ token }, at(31 * MINUTE))).toBeNull()
    expect(jwtCallback({ token: { id: 'sem-claims' } }, LOGIN)).toBeNull()

    const session = sessionCallback({
      session: { expires: 'x', user: {} } as unknown as Session,
      token,
    })
    expect(session.user).toEqual({
      id: user.id,
      role: 'member',
      sessionVersion: 3,
      mustChangePassword: false,
    })
  })

  it('authConfig usa estratégia jwt, maxAge de 30 min, updateAge 0 e cookie httpOnly/lax', () => {
    expect(authConfig.session).toEqual({ strategy: 'jwt', maxAge: 30 * 60, updateAge: 0 })
    expect(authConfig.cookies.sessionToken.options).toMatchObject({
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
    })
    expect(authConfig.pages.signIn).toBe('/login')
  })
})

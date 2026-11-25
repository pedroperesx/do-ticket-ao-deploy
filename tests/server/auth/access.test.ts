import { describe, expect, it } from 'vitest'
import { evaluateAccess, type AccessDbUser } from '@/server/auth/access'

const session = { user: { id: 'u1', sessionVersion: 2 } }
const member: NonNullable<AccessDbUser> = {
  active: true,
  role: 'member',
  sessionVersion: 2,
  mustChangePassword: false,
}

describe('evaluateAccess', () => {
  it('sem sessão → unauthenticated', () => {
    expect(evaluateAccess({ session: null, dbUser: member, need: 'user' })).toEqual({
      kind: 'unauthenticated',
    })
    expect(evaluateAccess({ session, dbUser: null, need: 'user' }).kind).toBe('unauthenticated')
  })

  it('usuário inativo → unauthenticated', () => {
    expect(evaluateAccess({ session, dbUser: { ...member, active: false }, need: 'user' }).kind).toBe(
      'unauthenticated',
    )
  })

  it('session_version divergente → unauthenticated', () => {
    expect(evaluateAccess({ session, dbUser: { ...member, sessionVersion: 3 }, need: 'user' }).kind).toBe(
      'unauthenticated',
    )
  })

  it('troca pendente → must-change-password', () => {
    expect(
      evaluateAccess({ session, dbUser: { ...member, mustChangePassword: true }, need: 'user' }).kind,
    ).toBe('must-change-password')
    expect(
      evaluateAccess({ session, dbUser: { ...member, role: 'admin', mustChangePassword: true }, need: 'admin' })
        .kind,
    ).toBe('must-change-password')
  })

  it('troca pendente permitida na tela de troca → ok', () => {
    expect(
      evaluateAccess({
        session,
        dbUser: { ...member, mustChangePassword: true },
        need: 'user',
        allowPendingPasswordChange: true,
      }).kind,
    ).toBe('ok')
  })

  it('member pedindo admin → forbidden', () => {
    expect(evaluateAccess({ session, dbUser: member, need: 'admin' }).kind).toBe('forbidden')
  })

  it('admin pedindo admin → ok', () => {
    expect(evaluateAccess({ session, dbUser: { ...member, role: 'admin' }, need: 'admin' }).kind).toBe('ok')
  })
})

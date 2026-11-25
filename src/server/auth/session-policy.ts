import type { Session, User } from 'next-auth'
import type { JWT } from 'next-auth/jwt'
import type { UserRole } from '../db/schema'
import { SESSION_ABSOLUTE_MS, SESSION_IDLE_SECONDS } from '../security-config'

export type SessionTimes = { loginAt: number; lastActivityAt: number }
export type SessionTimeVerdict = 'ok' | 'idle' | 'absolute'

/** Expiração por inatividade (30 min) e limite absoluto (8 h), com o relógio recebido (RF-4). */
export function evaluateSessionTimes(times: SessionTimes, now: Date): SessionTimeVerdict {
  const at = now.getTime()
  if (at - times.loginAt > SESSION_ABSOLUTE_MS) return 'absolute'
  if (at - times.lastActivityAt > SESSION_IDLE_SECONDS * 1000) return 'idle'
  return 'ok'
}

type TokenClaims = {
  id: string
  role: UserRole
  sessionVersion: number
  mustChangePassword: boolean
  loginAt: number
  lastActivityAt: number
}

function readClaims(token: JWT): TokenClaims | null {
  const { id, role, sessionVersion, mustChangePassword, loginAt, lastActivityAt } = token
  if (
    typeof id !== 'string' ||
    (role !== 'admin' && role !== 'member') ||
    typeof sessionVersion !== 'number' ||
    typeof mustChangePassword !== 'boolean' ||
    typeof loginAt !== 'number' ||
    typeof lastActivityAt !== 'number'
  ) {
    return null
  }
  return { id, role, sessionVersion, mustChangePassword, loginAt, lastActivityAt }
}

/**
 * Callback `jwt` puro. No login grava só as claims necessárias (nunca e-mail, nome ou senha);
 * nas demais chamadas invalida o token expirado (`null`) ou renova `lastActivityAt`.
 */
export function jwtCallback(params: { token: JWT; user?: User | null }, now: Date): JWT | null {
  const { token, user } = params
  if (user) {
    if (
      typeof user.id !== 'string' ||
      !user.role ||
      typeof user.sessionVersion !== 'number' ||
      typeof user.mustChangePassword !== 'boolean'
    ) {
      return null
    }
    return {
      sub: user.id,
      id: user.id,
      role: user.role,
      sessionVersion: user.sessionVersion,
      mustChangePassword: user.mustChangePassword,
      loginAt: user.loginAt ?? now.getTime(),
      lastActivityAt: now.getTime(),
    }
  }

  const claims = readClaims(token)
  if (!claims || evaluateSessionTimes(claims, now) !== 'ok') return null
  return { ...token, lastActivityAt: now.getTime() }
}

/** Callback `session`: expõe ao código só o necessário para as guardas. */
export function sessionCallback(params: { session: Session; token: JWT }): Session {
  const { session, token } = params
  return {
    expires: session.expires,
    user: {
      id: token.id ?? '',
      role: token.role ?? 'member',
      sessionVersion: token.sessionVersion ?? 0,
      mustChangePassword: token.mustChangePassword ?? true,
    },
  } as Session
}

import type { UserRole } from '../db/schema'

export type AccessSession = { user: { id: string; sessionVersion: number } } | null

export type AccessDbUser = {
  active: boolean
  role: UserRole
  sessionVersion: number
  mustChangePassword: boolean
} | null

export type AccessDecision =
  | { kind: 'ok' }
  | { kind: 'unauthenticated' }
  | { kind: 'must-change-password' }
  | { kind: 'forbidden' }

/**
 * Decisão de acesso pura (RNF-4): sessão, usuário atual do banco e a exigência da rota.
 * Usuário ausente, inativo ou com `session_version` diferente do token perde a sessão.
 */
export function evaluateAccess(params: {
  session: AccessSession
  dbUser: AccessDbUser
  need: 'user' | 'admin'
  allowPendingPasswordChange?: boolean
}): AccessDecision {
  const { session, dbUser, need, allowPendingPasswordChange = false } = params
  if (!session || !dbUser || !dbUser.active || dbUser.sessionVersion !== session.user.sessionVersion) {
    return { kind: 'unauthenticated' }
  }
  if (dbUser.mustChangePassword && !allowPendingPasswordChange) {
    return { kind: 'must-change-password' }
  }
  if (need === 'admin' && dbUser.role !== 'admin') {
    return { kind: 'forbidden' }
  }
  return { kind: 'ok' }
}

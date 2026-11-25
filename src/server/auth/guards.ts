import 'server-only'
import { eq } from 'drizzle-orm'
import { forbidden, redirect } from 'next/navigation'
import { z } from 'zod'
import { auth } from '@/auth'
import { getDb } from '../db'
import { users, type UserRole } from '../db/schema'
import { evaluateAccess, type AccessSession } from './access'

export type CurrentUser = {
  id: string
  name: string
  email: string
  role: UserRole
  active: boolean
  mustChangePassword: boolean
  sessionVersion: number
}

const idSchema = z.uuid()

/**
 * Destino de uma sessão revogada (usuário desativado ou `session_version` diferente). O JWT
 * continua válido no cookie, então mandar direto para /login faria o proxy devolver para
 * /painel em laço; esta rota confere a revogação no banco e encerra a sessão.
 */
export const SESSION_REVOKED_PATH = '/sessao-encerrada'

async function loadCurrentUser(id: string): Promise<CurrentUser | null> {
  if (!idSchema.safeParse(id).success) return null
  const db = await getDb()
  // Projeção explícita: password_hash nunca sai do banco por aqui.
  const [row] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      active: users.active,
      mustChangePassword: users.mustChangePassword,
      sessionVersion: users.sessionVersion,
    })
    .from(users)
    .where(eq(users.id, id))
    .limit(1)
  return row ?? null
}

async function loadAccess(): Promise<{ accessSession: AccessSession; dbUser: CurrentUser | null }> {
  const session = await auth()
  const accessSession: AccessSession = session?.user?.id
    ? { user: { id: session.user.id, sessionVersion: session.user.sessionVersion } }
    : null
  const dbUser = accessSession ? await loadCurrentUser(accessSession.user.id) : null
  return { accessSession, dbUser }
}

async function guard(need: 'user' | 'admin', allowPendingPasswordChange: boolean): Promise<CurrentUser> {
  const { accessSession, dbUser } = await loadAccess()
  const decision = evaluateAccess({ session: accessSession, dbUser, need, allowPendingPasswordChange })

  switch (decision.kind) {
    case 'unauthenticated':
      redirect(accessSession ? SESSION_REVOKED_PATH : '/login')
    case 'must-change-password':
      redirect('/trocar-senha')
    case 'forbidden':
      forbidden()
    case 'ok':
      if (!dbUser) redirect('/login')
      return dbUser
  }
}

/** Exige usuário autenticado, ativo e com sessão válida; troca pendente leva a /trocar-senha. */
export function requireUser(
  options: { allowPendingPasswordChange?: boolean } = {},
): Promise<CurrentUser> {
  return guard('user', options.allowPendingPasswordChange ?? false)
}

/** Exige perfil admin; `member` recebe "Acesso negado" (403). */
export function requireAdmin(): Promise<CurrentUser> {
  return guard('admin', false)
}

/** `true` quando há sessão no cookie, mas o banco a recusa (desativado, ausente ou versão antiga). */
export async function hasRevokedSession(): Promise<boolean> {
  const { accessSession, dbUser } = await loadAccess()
  if (!accessSession) return false
  const decision = evaluateAccess({
    session: accessSession,
    dbUser,
    need: 'user',
    allowPendingPasswordChange: true,
  })
  return decision.kind === 'unauthenticated'
}

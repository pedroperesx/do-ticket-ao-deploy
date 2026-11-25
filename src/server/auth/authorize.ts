import type { User } from 'next-auth'
import { loginSchema } from '@/lib/validation'
import { authenticate, type AuthDeps } from './auth-service'
import { InvalidCredentialsError, LockedOutError } from './errors'

/**
 * `authorize` do provedor de credenciais: valida a entrada, delega ao serviço de autenticação e
 * traduz o resultado em erros com `code` (RF-2, RF-3). O `User` devolvido não carrega senha.
 */
export async function authorizeCredentials(
  raw: Partial<Record<string, unknown>> | undefined,
  deps: AuthDeps,
): Promise<User> {
  const parsed = loginSchema.safeParse({ email: raw?.email, password: raw?.password })
  if (!parsed.success) throw new InvalidCredentialsError()

  const result = await authenticate(deps, parsed.data)
  if (!result.ok) {
    throw result.reason === 'locked' ? new LockedOutError() : new InvalidCredentialsError()
  }

  return {
    id: result.user.id,
    role: result.user.role,
    sessionVersion: result.user.sessionVersion,
    mustChangePassword: result.user.mustChangePassword,
    loginAt: result.loginAt,
  }
}

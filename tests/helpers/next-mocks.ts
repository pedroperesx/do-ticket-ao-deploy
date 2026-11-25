import type { Session } from 'next-auth'
import { vi } from 'vitest'
import type { Db } from '@/server/db/types'

/**
 * Substitutos de `next/navigation`, `next/cache`, `@/auth` e `@/server/db` para testar guardas,
 * páginas e Server Actions fora do Next. Uso em cada arquivo de teste:
 *
 *   vi.mock('next/navigation', async () => (await import('../helpers/next-mocks')).navigationModule)
 */

export class RedirectError extends Error {
  constructor(public readonly url: string) {
    super(`NEXT_REDIRECT:${url}`)
  }
}

export class ForbiddenError extends Error {
  constructor() {
    super('NEXT_HTTP_ERROR_FALLBACK;403')
  }
}

export const navigationModule = {
  redirect: vi.fn((url: string): never => {
    throw new RedirectError(url)
  }),
  forbidden: vi.fn((): never => {
    throw new ForbiddenError()
  }),
}

export const cacheModule = {
  revalidatePath: vi.fn(),
}

export const authState: { session: Session | null } = { session: null }

export const authModule = {
  auth: vi.fn(async () => authState.session),
  signIn: vi.fn(async () => undefined),
  signOut: vi.fn(async () => undefined),
}

export const dbState: { db: Db | null } = { db: null }

export const dbModule = {
  getDb: vi.fn(async () => {
    if (!dbState.db) throw new Error('dbState.db não configurado no teste')
    return dbState.db
  }),
}

/** Sessão como o Auth.js a entregaria para o usuário informado. */
export function sessionFor(user: {
  id: string
  role: 'admin' | 'member'
  sessionVersion: number
  mustChangePassword: boolean
}): Session {
  return {
    expires: new Date(Date.now() + 30 * 60_000).toISOString(),
    user: {
      id: user.id,
      role: user.role,
      sessionVersion: user.sessionVersion,
      mustChangePassword: user.mustChangePassword,
    },
  } as Session
}

export function signInAs(user: Parameters<typeof sessionFor>[0] | null): void {
  authState.session = user ? sessionFor(user) : null
}

/** Executa e devolve o erro lançado (redirect/forbidden), ou `undefined` se não lançar. */
export async function captureError(run: () => Promise<unknown>): Promise<unknown> {
  try {
    await run()
    return undefined
  } catch (error) {
    return error
  }
}

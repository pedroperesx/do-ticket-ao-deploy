const PROTECTED_PREFIXES = ['/painel', '/trocar-senha', '/admin'] as const

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

/**
 * Redirecionamento otimista do `proxy` (sem banco): só olha se existe sessão válida no cookie.
 * A autorização de verdade é feita por `requireUser`/`requireAdmin` (RNF-4).
 */
export function decideProxyRedirect(params: {
  pathname: string
  hasSession: boolean
}): '/login' | '/painel' | null {
  const { pathname, hasSession } = params
  if (!hasSession && PROTECTED_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))) {
    return '/login'
  }
  if (hasSession && pathname === '/login') return '/painel'
  return null
}

export type HeaderEntry = { key: string; value: string }

/** Cabeçalhos de segurança de todas as respostas (RNF-6); HSTS só em produção. */
export function securityHeaders(nodeEnv: string | undefined): HeaderEntry[] {
  const headers: HeaderEntry[] = [
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  ]
  if (nodeEnv === 'production') {
    headers.push({ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' })
  }
  return headers
}

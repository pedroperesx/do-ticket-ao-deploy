export const dynamic = 'force-dynamic'

/** Verificação de vida (RNF-9): pública e sem detalhes internos. */
export function GET(): Response {
  return Response.json({ status: 'ok' })
}

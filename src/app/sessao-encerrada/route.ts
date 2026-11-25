import { redirect } from 'next/navigation'
import { signOut } from '@/auth'
import { hasRevokedSession } from '@/server/auth/guards'

/**
 * Encerra no servidor uma sessão revogada (RF-10, RF-12) e leva ao login. Só apaga o cookie se o
 * banco confirmar a revogação, então um link externo não consegue derrubar uma sessão válida.
 */
export async function GET(): Promise<never> {
  if (await hasRevokedSession()) await signOut({ redirectTo: '/login' })
  redirect('/login')
}

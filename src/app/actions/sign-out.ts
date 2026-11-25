'use server'

import { signOut } from '@/auth'

/** "Sair" (RF-5): sempre permitido, mesmo com troca de senha pendente. */
export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: '/login' })
}

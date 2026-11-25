'use server'

import { signOut } from '@/auth'
import type { FieldErrors } from '@/lib/validation'
import { requireUser } from '@/server/auth/guards'
import { systemClock } from '@/server/clock'
import { getDb } from '@/server/db'
import { changePassword } from '@/server/users/password-change-service'

export type ChangePasswordState = { fieldErrors?: FieldErrors }

/** Troca de senha (RF-12): sucesso encerra a sessão e leva ao login com a nova senha. */
export async function changePasswordAction(
  _prev: ChangePasswordState,
  formData: FormData,
): Promise<ChangePasswordState> {
  const user = await requireUser({ allowPendingPasswordChange: true })

  const result = await changePassword(await getDb(), systemClock, {
    userId: user.id,
    currentPassword: formData.get('currentPassword') ?? undefined,
    newPassword: formData.get('newPassword') ?? undefined,
    confirmPassword: formData.get('confirmPassword') ?? undefined,
  })
  if (!result.ok) return { fieldErrors: result.fieldErrors }

  await signOut({ redirectTo: '/login?senha-alterada=1' })
  return {}
}

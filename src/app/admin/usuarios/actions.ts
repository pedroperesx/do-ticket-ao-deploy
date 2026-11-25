'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import type { FieldErrors } from '@/lib/validation'
import { requireAdmin } from '@/server/auth/guards'
import { systemClock } from '@/server/clock'
import { getDb } from '@/server/db'
import { createUser, deactivateUser } from '@/server/users/user-service'

const USERS_PATH = '/admin/usuarios'

export type CreateUserState = {
  ok?: boolean
  message?: string
  fieldErrors?: FieldErrors
  /** Valores para repreencher o formulário; a senha nunca volta. */
  values?: { name: string; email: string; role: string }
}

function text(formData: FormData, name: string): string {
  const value = formData.get(name)
  return typeof value === 'string' ? value : ''
}

/** Cadastro de usuário (RF-8). Só admin: `requireAdmin()` antes de qualquer leitura. */
export async function createUserAction(
  _prev: CreateUserState,
  formData: FormData,
): Promise<CreateUserState> {
  await requireAdmin()

  const values = { name: text(formData, 'name'), email: text(formData, 'email'), role: text(formData, 'role') }
  const result = await createUser(await getDb(), { ...values, password: text(formData, 'password') })
  if (!result.ok) return { ok: false, fieldErrors: result.fieldErrors, values }

  revalidatePath(USERS_PATH)
  return { ok: true, message: 'Usuário cadastrado.' }
}

export type DeactivateUserState = { ok?: boolean; error?: string }

const targetSchema = z.object({ targetId: z.uuid({ error: 'Usuário inválido.' }) })

/** Desativação (RF-10). Só admin; o alvo é validado como uuid. */
export async function deactivateUserAction(
  _prev: DeactivateUserState,
  formData: FormData,
): Promise<DeactivateUserState> {
  const admin = await requireAdmin()

  const parsed = targetSchema.safeParse({ targetId: formData.get('targetId') })
  if (!parsed.success) return { ok: false, error: 'Usuário inválido.' }

  const result = await deactivateUser(await getDb(), systemClock, {
    actorId: admin.id,
    targetId: parsed.data.targetId,
  })
  if (!result.ok) return { ok: false, error: result.error }

  revalidatePath(USERS_PATH)
  return { ok: true }
}

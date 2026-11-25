'use server'

import { AuthError, CredentialsSignin } from 'next-auth'
import { signIn } from '@/auth'
import {
  GENERIC_SIGN_IN_ERROR_MESSAGE,
  INVALID_CREDENTIALS_MESSAGE,
  LOCKED_OUT_MESSAGE,
} from '@/server/auth/errors'

export type LoginState = { error?: string; email?: string }

/**
 * Login (RF-1, RF-2, RF-3). Valida e autentica pelo provedor de credenciais; o estado devolvido
 * nunca contém a senha. Erros que não são do Auth.js (como o redirect do sucesso) são relançados.
 */
export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const emailValue = formData.get('email')
  const passwordValue = formData.get('password')
  const email = typeof emailValue === 'string' ? emailValue : ''
  const password = typeof passwordValue === 'string' ? passwordValue : ''

  try {
    await signIn('credentials', { email, password, redirectTo: '/painel' })
    return {}
  } catch (error) {
    if (error instanceof CredentialsSignin) {
      return {
        email,
        error: error.code === 'locked' ? LOCKED_OUT_MESSAGE : INVALID_CREDENTIALS_MESSAGE,
      }
    }
    if (error instanceof AuthError) return { email, error: GENERIC_SIGN_IN_ERROR_MESSAGE }
    throw error
  }
}

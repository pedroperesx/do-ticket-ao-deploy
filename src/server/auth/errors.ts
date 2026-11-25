import { CredentialsSignin } from 'next-auth'

export const INVALID_CREDENTIALS_MESSAGE = 'E-mail ou senha inválidos.'
export const LOCKED_OUT_MESSAGE = 'Muitas tentativas. Tente novamente em alguns minutos.'
export const GENERIC_SIGN_IN_ERROR_MESSAGE = 'Não foi possível entrar. Tente novamente.'

/** Falha de login neutra (RF-2): mesmo código para senha errada, e-mail inexistente e inativo. */
export class InvalidCredentialsError extends CredentialsSignin {
  code = 'invalid_credentials'
}

/** Login bloqueado temporariamente por excesso de tentativas (RF-3). */
export class LockedOutError extends CredentialsSignin {
  code = 'locked'
}

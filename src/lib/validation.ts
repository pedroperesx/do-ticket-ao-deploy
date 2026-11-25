import { z } from 'zod'
import {
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '@/server/security-config'

export const MESSAGES = {
  invalidEmail: 'Informe um e-mail válido.',
  passwordLength: `A senha deve ter entre ${PASSWORD_MIN_LENGTH} e ${PASSWORD_MAX_LENGTH} caracteres.`,
  passwordEqualsEmail: 'A senha não pode ser igual ao e-mail.',
  confirmationMismatch: 'A confirmação não confere com a nova senha.',
  newEqualsCurrent: 'A nova senha deve ser diferente da atual.',
  invalidName: `Informe um nome de 1 a ${NAME_MAX_LENGTH} caracteres.`,
  invalidRole: 'Perfil inválido.',
  requiredPassword: 'Informe a senha.',
  requiredCurrentPassword: 'Informe a senha atual.',
} as const

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase()
}

export const emailSchema = z
  .string({ error: MESSAGES.invalidEmail })
  .trim()
  .toLowerCase()
  .max(EMAIL_MAX_LENGTH, { error: MESSAGES.invalidEmail })
  .pipe(z.email({ error: MESSAGES.invalidEmail }))

export const nameSchema = z
  .string({ error: MESSAGES.invalidName })
  .trim()
  .min(1, { error: MESSAGES.invalidName })
  .max(NAME_MAX_LENGTH, { error: MESSAGES.invalidName })

export const roleSchema = z.enum(['admin', 'member'], { error: MESSAGES.invalidRole })

/** Política de senha (RNF-2): só tamanho, sem regras de composição. */
export const passwordSchema = z
  .string({ error: MESSAGES.passwordLength })
  .min(PASSWORD_MIN_LENGTH, { error: MESSAGES.passwordLength })
  .max(PASSWORD_MAX_LENGTH, { error: MESSAGES.passwordLength })

export function passwordNotEqualEmail(password: string, email: string): boolean {
  return normalizeEmail(password) !== normalizeEmail(email)
}

/** No login não se aplica a política (só o limite de tamanho), para não revelar regras. */
export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string({ error: MESSAGES.requiredPassword })
    .min(1, { error: MESSAGES.requiredPassword })
    .max(PASSWORD_MAX_LENGTH, { error: MESSAGES.passwordLength }),
})

export const createUserSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    role: roleSchema,
    password: passwordSchema,
  })
  .refine((data) => passwordNotEqualEmail(data.password, data.email), {
    error: MESSAGES.passwordEqualsEmail,
    path: ['password'],
  })

export type CreateUserInput = z.input<typeof createUserSchema>

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ error: MESSAGES.requiredCurrentPassword })
      .min(1, { error: MESSAGES.requiredCurrentPassword })
      .max(PASSWORD_MAX_LENGTH, { error: MESSAGES.passwordLength }),
    newPassword: passwordSchema,
    confirmPassword: z.string({ error: MESSAGES.confirmationMismatch }),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    error: MESSAGES.confirmationMismatch,
    path: ['confirmPassword'],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    error: MESSAGES.newEqualsCurrent,
    path: ['newPassword'],
  })

export type ChangePasswordInput = z.input<typeof changePasswordSchema>

export const seedAdminSchema = z
  .object({
    ADMIN_EMAIL: emailSchema,
    ADMIN_NAME: nameSchema,
    ADMIN_PASSWORD: passwordSchema,
  })
  .refine((data) => passwordNotEqualEmail(data.ADMIN_PASSWORD, data.ADMIN_EMAIL), {
    error: MESSAGES.passwordEqualsEmail,
    path: ['ADMIN_PASSWORD'],
  })

export type FieldErrors = Record<string, string>

/** Converte um erro do Zod no primeiro erro de cada campo, para exibir no formulário. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const result: FieldErrors = {}
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.map(String).join('.') : '_form'
    result[key] ??= issue.message
  }
  return result
}

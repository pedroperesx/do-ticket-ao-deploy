import { describe, expect, it } from 'vitest'
import {
  changePasswordSchema,
  createUserSchema,
  emailSchema,
  fieldErrors,
  nameSchema,
  normalizeEmail,
  passwordSchema,
  roleSchema,
} from '@/lib/validation'

const validUser = {
  name: 'Maria Souza',
  email: 'maria@exemplo.com',
  role: 'member',
  password: 'uma senha longa',
}

describe('validação', () => {
  it('normaliza e-mail com espaços e maiúsculas', () => {
    expect(normalizeEmail('  Maria@Exemplo.COM ')).toBe('maria@exemplo.com')
    expect(emailSchema.parse('  Maria@Exemplo.COM ')).toBe('maria@exemplo.com')
    const invalid = emailSchema.safeParse('nao-e-email')
    expect(invalid.success).toBe(false)
    expect(invalid.error?.issues[0]?.message).toBe('Informe um e-mail válido.')
  })

  it('senha com 11 caracteres é recusada; com 12 é aceita', () => {
    const short = passwordSchema.safeParse('a'.repeat(11))
    expect(short.success).toBe(false)
    expect(short.error?.issues[0]?.message).toBe('A senha deve ter entre 12 e 128 caracteres.')
    expect(passwordSchema.safeParse('a'.repeat(12)).success).toBe(true)
  })

  it('senha com 128 é aceita; com 129 é recusada', () => {
    expect(passwordSchema.safeParse('a'.repeat(128)).success).toBe(true)
    expect(passwordSchema.safeParse('a'.repeat(129)).success).toBe(false)
  })

  it('senha só com letras minúsculas é aceita (sem regra de composição)', () => {
    expect(passwordSchema.safeParse('abcdefghijklmn').success).toBe(true)
  })

  it('senha igual ao e-mail (ignorando caixa) é recusada no cadastro', () => {
    const result = createUserSchema.safeParse({
      ...validUser,
      email: 'pessoa.longa@exemplo.com',
      password: 'Pessoa.Longa@Exemplo.com',
    })
    expect(result.success).toBe(false)
    expect(result.error && fieldErrors(result.error)).toEqual({
      password: 'A senha não pode ser igual ao e-mail.',
    })
    expect(createUserSchema.safeParse(validUser).success).toBe(true)
  })

  it('nome vazio ou com 101 caracteres é recusado', () => {
    expect(nameSchema.safeParse('   ').error?.issues[0]?.message).toBe(
      'Informe um nome de 1 a 100 caracteres.',
    )
    expect(nameSchema.safeParse('a'.repeat(101)).success).toBe(false)
    expect(nameSchema.safeParse('a'.repeat(100)).success).toBe(true)
  })

  it('perfil fora de admin|member é recusado', () => {
    const result = roleSchema.safeParse('owner')
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe('Perfil inválido.')
  })

  it('troca: confirmação diferente é recusada com erro no campo confirmPassword', () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: 'senha-provisoria-1',
      newPassword: 'nova senha bem longa',
      confirmPassword: 'outra senha bem longa',
    })
    expect(result.success).toBe(false)
    expect(result.error && fieldErrors(result.error)).toEqual({
      confirmPassword: 'A confirmação não confere com a nova senha.',
    })
  })

  it('troca: nova igual à atual é recusada', () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: 'mesma senha longa',
      newPassword: 'mesma senha longa',
      confirmPassword: 'mesma senha longa',
    })
    expect(result.success).toBe(false)
    expect(result.error && fieldErrors(result.error)).toEqual({
      newPassword: 'A nova senha deve ser diferente da atual.',
    })
  })
})

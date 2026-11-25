import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loginAction } from '@/app/login/actions'
import { InvalidCredentialsError, LockedOutError } from '@/server/auth/errors'
import { authModule, captureError, RedirectError } from '../helpers/next-mocks'

vi.mock('@/auth', async () => (await import('../helpers/next-mocks')).authModule)

const PASSWORD = 'senha-digitada-secreta'

const form = (email: string, password = PASSWORD) => {
  const data = new FormData()
  data.set('email', email)
  data.set('password', password)
  return data
}

describe('loginAction', () => {
  beforeEach(() => {
    authModule.signIn.mockReset()
  })

  it('senha errada, e-mail inexistente e usuário desativado produzem estados idênticos', async () => {
    authModule.signIn.mockRejectedValue(new InvalidCredentialsError())
    const states = [
      await loginAction({}, form('alguem@exemplo.com')),
      await loginAction({}, form('alguem@exemplo.com')),
      await loginAction({}, form('alguem@exemplo.com')),
    ]
    expect(states[0]).toEqual({ email: 'alguem@exemplo.com', error: 'E-mail ou senha inválidos.' })
    expect(states[1]).toEqual(states[0])
    expect(states[2]).toEqual(states[0])
  })

  it("bloqueio produz 'Muitas tentativas. Tente novamente em alguns minutos.'", async () => {
    authModule.signIn.mockRejectedValue(new LockedOutError())
    expect(await loginAction({}, form('alguem@exemplo.com'))).toEqual({
      email: 'alguem@exemplo.com',
      error: 'Muitas tentativas. Tente novamente em alguns minutos.',
    })
  })

  it('estado devolvido não contém a senha digitada', async () => {
    authModule.signIn.mockRejectedValue(new InvalidCredentialsError())
    const state = await loginAction({}, form('alguem@exemplo.com'))
    expect(JSON.stringify(state)).not.toContain(PASSWORD)
  })

  it('sucesso relança o redirect para /painel', async () => {
    authModule.signIn.mockRejectedValue(new RedirectError('/painel'))
    const error = await captureError(() => loginAction({}, form('alguem@exemplo.com')))
    expect(error).toBeInstanceOf(RedirectError)
    expect((error as RedirectError).url).toBe('/painel')
    expect(authModule.signIn).toHaveBeenCalledWith('credentials', {
      email: 'alguem@exemplo.com',
      password: PASSWORD,
      redirectTo: '/painel',
    })
  })
})

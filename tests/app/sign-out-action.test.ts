import { describe, expect, it, vi } from 'vitest'
import { signOutAction } from '@/app/actions/sign-out'
import { authModule } from '../helpers/next-mocks'

vi.mock('@/auth', async () => (await import('../helpers/next-mocks')).authModule)

describe('signOutAction', () => {
  it('Sair chama signOut com redirectTo /login', async () => {
    await signOutAction()
    expect(authModule.signOut).toHaveBeenCalledWith({ redirectTo: '/login' })
  })
})

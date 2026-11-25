import NextAuth from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import { authConfig } from './auth.config'
import { authorizeCredentials } from './server/auth/authorize'
import { systemClock } from './server/clock'
import { getDb } from './server/db'

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: 'E-mail', type: 'email' },
        password: { label: 'Senha', type: 'password' },
      },
      authorize: async (credentials) =>
        authorizeCredentials(credentials, { db: await getDb(), clock: systemClock }),
    }),
  ],
})

import type { NextAuthConfig } from 'next-auth'
import { SESSION_IDLE_SECONDS } from '@/server/security-config'
import { jwtCallback, sessionCallback } from '@/server/auth/session-policy'

const isProduction = process.env.NODE_ENV === 'production'

/**
 * Configuração do Auth.js sem provedores, sem banco e sem argon2: é a usada pelo `proxy.ts`.
 * `src/auth.ts` acrescenta o provedor de credenciais.
 */
export const authConfig = {
  providers: [],
  trustHost: true,
  pages: { signIn: '/login' },
  session: { strategy: 'jwt', maxAge: SESSION_IDLE_SECONDS, updateAge: 0 },
  cookies: {
    sessionToken: {
      name: isProduction ? '__Secure-authjs.session-token' : 'authjs.session-token',
      options: { httpOnly: true, sameSite: 'lax', path: '/', secure: isProduction },
    },
  },
  callbacks: {
    jwt: ({ token, user }) => jwtCallback({ token, user }, new Date()),
    session: ({ session, token }) => sessionCallback({ session, token }),
  },
} satisfies NextAuthConfig

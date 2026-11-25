import type { UserRole } from '@/server/db/schema'

declare module '@auth/core/types' {
  /** Objeto devolvido por `authorize` (nunca carrega senha nem hash). */
  interface User {
    role?: UserRole
    sessionVersion?: number
    mustChangePassword?: boolean
    loginAt?: number
  }

  interface Session {
    user: {
      id: string
      role: UserRole
      sessionVersion: number
      mustChangePassword: boolean
    }
  }
}

declare module '@auth/core/jwt' {
  /** Claims mínimas do token (RNF-3). */
  interface JWT {
    id?: string
    role?: UserRole
    sessionVersion?: number
    mustChangePassword?: boolean
    loginAt?: number
    lastActivityAt?: number
  }
}

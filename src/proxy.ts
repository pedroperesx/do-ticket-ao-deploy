import NextAuth from 'next-auth'
import { NextResponse } from 'next/server'
import { authConfig } from './auth.config'
import { decideProxyRedirect } from './server/auth/proxy-decision'

// Só a configuração sem banco: o proxy decodifica o JWT, renova o cookie e redireciona.
const { auth } = NextAuth(authConfig)

export default auth((request) => {
  const target = decideProxyRedirect({
    pathname: request.nextUrl.pathname,
    hasSession: Boolean(request.auth?.user),
  })
  if (target) return NextResponse.redirect(new URL(target, request.nextUrl))
  return NextResponse.next()
})

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}

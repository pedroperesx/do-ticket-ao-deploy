import type { NextConfig } from 'next'
import { securityHeaders } from './src/server/security-headers'

const nextConfig: NextConfig = {
  output: 'standalone',
  serverExternalPackages: ['@electric-sql/pglite', '@node-rs/argon2'],
  experimental: {
    // Necessário no Next 16.4 para `forbidden()` e `forbidden.tsx` (ainda experimentais).
    authInterrupts: true,
  },
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders(process.env.NODE_ENV) }]
  },
}

export default nextConfig

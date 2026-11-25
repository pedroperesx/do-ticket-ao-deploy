import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  serverExternalPackages: ['@electric-sql/pglite', '@node-rs/argon2'],
  experimental: {
    // Necessário no Next 16.4 para `forbidden()` e `forbidden.tsx` (ainda experimentais).
    authInterrupts: true,
  },
}

export default nextConfig

import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: {
      'server-only': fileURLToPath(new URL('./tests/helpers/empty-module.ts', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Cada arquivo sobe um PGlite (WASM) e calcula hashes argon2: metade dos núcleos evita
    // disputa de CPU que estoura o tempo dos hooks.
    maxWorkers: '50%',
    testTimeout: 20000,
    hookTimeout: 20000,
    // next-auth importa `next/server` sem extensão (ESM), o que o Node não resolve fora do Vite.
    server: { deps: { inline: ['next-auth'] } },
  },
})

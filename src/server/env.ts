import { z } from 'zod'

const DEFAULT_PGLITE_DATA_DIR = '.data/pglite'

export type AppEnv = {
  nodeEnv: 'development' | 'production' | 'test'
  databaseUrl: string | undefined
  authSecret: string | undefined
  pgliteDataDir: string
}

const optionalNonEmpty = z
  .string()
  .optional()
  .transform((value) => (value && value.trim() !== '' ? value : undefined))

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).catch('development'),
  DATABASE_URL: optionalNonEmpty,
  AUTH_SECRET: optionalNonEmpty,
  PGLITE_DATA_DIR: optionalNonEmpty,
})

type EnvSource = Record<string, string | undefined>

/**
 * Lê e valida as variáveis de ambiente. Em produção, a ausência de `DATABASE_URL` ou
 * `AUTH_SECRET` interrompe a inicialização (RNF-7). A mensagem cita só o nome da variável.
 */
export function loadEnv(source: EnvSource = process.env): AppEnv {
  const parsed = envSchema.parse({
    NODE_ENV: source.NODE_ENV,
    DATABASE_URL: source.DATABASE_URL,
    AUTH_SECRET: source.AUTH_SECRET,
    PGLITE_DATA_DIR: source.PGLITE_DATA_DIR,
  })

  if (parsed.NODE_ENV === 'production') {
    const missing = (['DATABASE_URL', 'AUTH_SECRET'] as const).filter((name) => !parsed[name])
    if (missing.length > 0) {
      throw new Error(
        `Configuração inválida: defina ${missing.join(' e ')} para iniciar em produção.`,
      )
    }
  }

  return {
    nodeEnv: parsed.NODE_ENV,
    databaseUrl: parsed.DATABASE_URL,
    authSecret: parsed.AUTH_SECRET,
    pgliteDataDir: parsed.PGLITE_DATA_DIR ?? DEFAULT_PGLITE_DATA_DIR,
  }
}

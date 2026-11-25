/**
 * `yarn db:seed-admin`: cria o primeiro administrador a partir de ADMIN_EMAIL, ADMIN_NAME e
 * ADMIN_PASSWORD. Idempotente. Nunca imprime a senha.
 */
import { getDatabase } from '@/server/db'
import { runMigrations } from '@/server/db/migrate'
import { describeSeedResult, SEED_VARIABLES, seedAdmin } from '@/server/users/seed-admin'

async function main(): Promise<number> {
  if (SEED_VARIABLES.some((name) => !process.env[name])) {
    console.error('Defina ADMIN_EMAIL, ADMIN_NAME e ADMIN_PASSWORD.')
    return 1
  }
  const { db, driver } = await getDatabase()
  await runMigrations(db, driver)
  const result = await seedAdmin(db, {
    ADMIN_EMAIL: process.env.ADMIN_EMAIL,
    ADMIN_NAME: process.env.ADMIN_NAME,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
  })
  const message = describeSeedResult(result)
  if (result.status === 'invalid') {
    console.error(message)
    return 1
  }
  console.log(message)
  return 0
}

main()
  .then((code) => process.exit(code))
  .catch((error: unknown) => {
    console.error('Falha ao criar o administrador:', error instanceof Error ? error.message : error)
    process.exit(1)
  })

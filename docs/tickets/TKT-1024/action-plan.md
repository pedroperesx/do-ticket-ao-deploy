# Plano de ação — TKT-1024: Sistema com controle de acesso via login e senha

- **Entrada:** `docs/tickets/TKT-1024/description.md` (etapa 1, aprovada).
- **Branch:** `TKT-1024/sistema-controle-acesso-login-senha` (criada a partir da `main` com
  `git switch -c TKT-1024/sistema-controle-acesso-login-senha`).
- **Commits:** um por tarefa, mensagem `<tipo>(TKT-1024): <título da tarefa>` com o rodapé
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Ambiente conferido (2026-11-24)

| Item | Resultado | Consequência para o plano |
|---|---|---|
| Node (via `source ~/.nvm/nvm.sh`) | `v22.23.5`; `.nvmrc` = `22` | Todo comando de shell começa com `source ~/.nvm/nvm.sh &&`. |
| Yarn | `1.22.22` | `packageManager: "yarn@1.22.22"` no `package.json`; lockfile `yarn.lock`. |
| npm / registro | `10.9.9`; `npm view` respondeu para todos os pacotes | Instalação pela rede funciona; versões abaixo foram lidas do registro. |
| Docker | ausente | `Dockerfile` não é construído localmente; só no workflow. |
| PostgreSQL (`psql`, `pg_ctl`) | ausente | Dev e testes usam PGlite; nenhum teste depende de PostgreSQL real. |
| Git | repositório na `main`, sem remoto configurado, `description.md` e `timing.csv` não rastreados | O executor cria a branch; não há push (regra 4). |

### Versões fixadas (exatas, sem `^`)

Lidas do registro npm em 2026-11-24. Use exatamente estas; se alguma falhar na instalação,
registre o desvio no `solution-summary.md`.

| Pacote | Versão | Observação |
|---|---|---|
| `next` | `16.4.6` | |
| `react`, `react-dom` | `19.3.1` | |
| `next-auth` | `5.0.0-beta.32` | É a tag `beta` (v5); a `latest` ainda é 4.24.15. Traz `@auth/core` 0.41.3. |
| `drizzle-orm` | `0.45.4` | peer `@electric-sql/pglite >=0.2.0`, `postgres >=3`. |
| `drizzle-kit` | `0.31.11` | dev |
| `@electric-sql/pglite` | `0.6.0` | |
| `postgres` (postgres-js) | `4.1.1` | driver de produção |
| `@node-rs/argon2` | `2.2.2` | binário glibc pronto (base bookworm) |
| `zod` | `4.6.7` | |
| `server-only` | `0.0.1` | |
| `clsx` | `2.1.1` | |
| `tailwind-merge` | `3.7.1` | |
| `class-variance-authority` | `0.7.1` | |
| `tailwindcss`, `@tailwindcss/postcss` | `4.3.5` | dev |
| `typescript` | `5.9.3` | dev. **Não** usar a `latest` 7.0.2: `typescript-eslint` 8.74 exige `<6.1.0`. |
| `eslint` | `9.39.5` | dev. **Não** usar a `latest` 10.x: `eslint-plugin-react` (dependência do `eslint-config-next`) aceita só até `^9.7`. |
| `eslint-config-next` | `16.4.6` | dev |
| `vitest` | `5.1.1` | dev; exige Node `^22.12.0` (ok com 22.23.5); traz `vite` 8. |
| `vite-tsconfig-paths` | `6.1.1` | dev |
| `tsx` | `4.23.15` | dev; roda `scripts/seed-admin.ts` |
| `@types/node` | `22.20.5` | dev; linha 22 para casar com o runtime |
| `@types/react` | `19.3.1` | dev |
| `@types/react-dom` | `19.3.0` | dev |

Ações do GitHub (majors atuais conferidos com `git ls-remote`): `actions/checkout@v7`,
`actions/setup-node@v7`, `docker/setup-buildx-action@v4`, `docker/login-action@v4`,
`docker/metadata-action@v6`, `docker/build-push-action@v7`.

## Restrições globais

1. **Escopo.** Só o que está em `description.md`. Nada da lista "Fora de escopo".
2. **Shell.** Todo comando com Node/Yarn: `source ~/.nvm/nvm.sh && <comando>`, na raiz do
   repositório. Sem Docker, sem PostgreSQL local.
3. **Proibido:** `git push`, merge, tag, release, `gh workflow run`, commit na `main`, editar
   `timing.csv` ou artefatos de outras etapas (exceto marcar checkboxes deste plano).
4. **Segredos.** Só por variável de ambiente. `.env` nunca é commitado; `.env.example` com valores
   fictícios. Nenhum hash real em código (o hash fictício do RF-2 é de uma string aleatória
   descartada e não é segredo).
5. **Senhas.** Nunca em log, resposta, estado de formulário devolvido ao cliente ou token. Toda
   leitura de usuário para a interface usa uma projeção sem `password_hash`.
6. **Autorização.** Toda página protegida e toda Server Action chama `requireUser()` ou
   `requireAdmin()` **como primeira instrução**. `src/proxy.ts` nunca consulta o banco.
7. **Validação.** Toda entrada de formulário passa por schema Zod no servidor antes de qualquer
   acesso a banco.
8. **Relógio.** Regras de tempo (bloqueio, expiração) recebem `now: Date` ou um `Clock` injetável;
   testes usam relógio fixo, nunca `setTimeout` ou espera real.
9. **Constantes.** Limites de segurança só em `src/server/security-config.ts`; nenhum número
   mágico repetido em outro arquivo.
10. **Idioma.** Textos de interface e mensagens em pt-BR com acentuação; identificadores em inglês.
11. **TypeScript estrito** (`strict: true`, `noUncheckedIndexedAccess: true`); sem `any` explícito
    e sem `@ts-ignore`.
12. **Testes.** Vitest em ambiente `node`, PGlite em memória com as migrações de `drizzle/`
    aplicadas por suíte (`tests/helpers/test-db.ts`). Nenhum teste pulado (`.skip`/`.todo`).
13. **APIs de biblioteca.** Antes de usar API de Next 16, Auth.js v5 beta, Drizzle ou PGlite,
    confira os tipos em `node_modules` (as notas de API deste plano são orientação, não verdade).
14. **Pronto** = critério da tarefa verde e, a partir da tarefa 1, `yarn verify` verde com a
    contagem de testes conferida na saída.

## Decisões de implementação (complementam a descrição)

- **Criação da estrutura Next.js à mão.** A raiz já tem `AGENTS.md`, `CLAUDE.md`, `.claude/`,
  `docs/`, `scripts/` e o `create-next-app` recusa diretório não vazio. A tarefa 1 cria os
  arquivos manualmente (lista exata abaixo) e instala as versões fixadas com `yarn add --exact`.
  Não usar `create-next-app` nem a CLI do shadcn (interativas e geram versões não fixadas).
- **Código em `src/`** com alias `@/*` → `src/*`. `scripts/` continua com `stage.sh` e
  `timing-report.mjs` e recebe `seed-admin.ts`.
- **Lint:** Next 16 não tem mais `next lint`; usar `eslint .` com `eslint.config.mjs` (flat
  config) estendendo `eslint-config-next/core-web-vitals` e `eslint-config-next/typescript`.
- **Typecheck:** `next typegen && tsc --noEmit` (o `next-env.d.ts` está no `.gitignore` e precisa
  ser gerado antes do `tsc`).
- **Auth.js dividido em dois arquivos:** `src/auth.config.ts` (sem provedores, sem banco, sem
  argon2; callbacks `jwt`/`session`, páginas, cookie, `maxAge`) usado pelo `proxy.ts`, e
  `src/auth.ts` (config completa com o provedor de credenciais) usado pelo resto.
- **Expiração por inatividade com relógio testável:** além de `session.maxAge = 30 min` com
  `updateAge = 0` (o cookie é reemitido a cada requisição que passa pelo `proxy`), o token guarda
  `lastActivityAt`; o callback `jwt` invalida o token quando `now - lastActivityAt > 30 min` ou
  `now - loginAt > 8 h` e, se válido, atualiza `lastActivityAt`. A regra fica numa função pura
  testada com relógio fixo (ver Ajustes).
- **403 "Acesso negado":** `forbidden()` de `next/navigation` com `src/app/forbidden.tsx` e
  `experimental.authInterrupts: true` no `next.config.ts` (conferir no Next 16.4.6 se a flag ainda
  é exigida; se `forbidden()` já for estável, remover a flag e registrar).
- **Guardas testáveis:** a decisão de acesso é uma função pura (`evaluateAccess`) que devolve
  `{ kind: 'ok' | 'unauthenticated' | 'must-change-password' | 'forbidden' }`; `requireUser` e
  `requireAdmin` só traduzem o resultado em `redirect('/login')`, `redirect('/trocar-senha')` ou
  `forbidden()`.
- **Serviços recebem dependências:** `db`, `clock` e (quando houver) `hasher` são parâmetros.
  Server Actions são finas: guarda → Zod → serviço → `revalidatePath`/`redirect`.
- **Migrações na inicialização** via `src/instrumentation.ts` (`register()`, runtime `nodejs`):
  valida o ambiente (RNF-7), aplica as migrações pendentes de `drizzle/` com o migrator do driver
  em uso e, se `ADMIN_EMAIL`, `ADMIN_NAME` e `ADMIN_PASSWORD` estiverem todos definidos, roda o
  seed idempotente. Isso dispensa `tsx` e `drizzle-kit` dentro da imagem (ver Ajustes).
- **Pacotes externos ao bundle:** `serverExternalPackages: ['@electric-sql/pglite',
  '@node-rs/argon2']` no `next.config.ts`.
- **Componentes no estilo shadcn/ui escritos à mão** em `src/components/ui/` (`button`, `input`,
  `label`, `card`, `alert`) com `cva` + `cn()` (`clsx` + `tailwind-merge`).

## Mapa de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `package.json` | dependências fixadas, `packageManager`, scripts (`dev`, `build`, `start`, `lint`, `typecheck`, `test`, `verify`, `db:generate`, `db:seed-admin`) |
| `yarn.lock` | lockfile (commitado) |
| `tsconfig.json` | TS estrito, alias `@/*`, inclui `src`, `tests`, `scripts/*.ts` e configs |
| `next.config.ts` | `output: 'standalone'`, `serverExternalPackages`, `authInterrupts`, cabeçalhos de segurança |
| `eslint.config.mjs` | flat config do Next; ignora `.next/`, `drizzle/meta/`, `coverage/` |
| `postcss.config.mjs` | plugin `@tailwindcss/postcss` |
| `vitest.config.ts` | ambiente `node`, alias `@`, `server-only` → módulo vazio, `tests/**/*.test.ts` |
| `drizzle.config.ts` | `dialect: 'postgresql'`, schema `src/server/db/schema.ts`, saída `drizzle/` |
| `drizzle/` | migração SQL gerada pelo Drizzle Kit (versionada) |
| `src/server/security-config.ts` | constantes de segurança nomeadas |
| `src/server/env.ts` | `loadEnv()`: leitura e validação das variáveis, falha em produção |
| `src/server/clock.ts` | tipo `Clock` e `systemClock` |
| `src/server/db/schema.ts` | tabelas `users`, `login_attempts`, enum `user_role` |
| `src/server/db/index.ts` | `getDb()` (PostgreSQL com `DATABASE_URL`, PGlite em `.data/` fora de produção), tipo `Db` |
| `src/server/db/migrate.ts` | `runMigrations(db)` para o driver em uso |
| `src/lib/validation.ts` | schemas Zod: e-mail, nome, perfil, política de senha, formulários |
| `src/lib/utils.ts` | `cn()` |
| `src/server/auth/password.ts` | `hashPassword`, `verifyPassword`, `verifyAgainstDummy` (argon2id, parâmetros do RNF-1) |
| `src/server/auth/auth-service.ts` | `authenticate()` com bloqueio, mensagem neutra, relógio injetável |
| `src/server/auth/session-policy.ts` | `evaluateSessionTimes()` (inatividade e limite absoluto) e callback `jwt` puro |
| `src/server/auth/errors.ts` | `InvalidCredentialsError` e `LockedOutError` (`CredentialsSignin` com `code`) e mensagens |
| `src/auth.config.ts` | config Auth.js sem banco (proxy) |
| `src/auth.ts` | `NextAuth()` completo: provedor de credenciais, `auth`, `signIn`, `signOut`, `handlers` |
| `src/types/next-auth.d.ts` | ampliação de tipos de `Session`/`JWT` |
| `src/app/api/auth/[...nextauth]/route.ts` | handlers do Auth.js |
| `src/server/auth/access.ts` | `evaluateAccess()` puro |
| `src/server/auth/guards.ts` | `requireUser()`, `requireAdmin()` (`server-only`) |
| `src/server/users/user-service.ts` | `createUser`, `listUsers`, `deactivateUser` |
| `src/server/users/password-change-service.ts` | `changePassword` |
| `src/server/users/seed-admin.ts` | `seedAdmin()` idempotente |
| `scripts/seed-admin.ts` | CLI de `yarn db:seed-admin` |
| `src/proxy.ts` | redirecionamento otimista + renovação do cookie |
| `src/server/auth/proxy-decision.ts` | `decideProxyRedirect()` puro |
| `src/app/api/health/route.ts` | `GET /api/health` |
| `src/instrumentation.ts` | inicialização: ambiente, migrações, seed opcional |
| `src/app/layout.tsx`, `src/app/globals.css` | layout raiz `lang="pt-BR"`, Tailwind v4 |
| `src/app/page.tsx` | `/` redireciona para `/painel` ou `/login` |
| `src/app/login/page.tsx`, `src/app/login/actions.ts`, `src/app/login/login-form.tsx` | tela e ação de login |
| `src/app/painel/page.tsx` | painel de boas-vindas |
| `src/components/sign-out-button.tsx`, `src/app/actions/sign-out.ts` | botão "Sair" e ação |
| `src/app/trocar-senha/page.tsx`, `actions.ts`, `change-password-form.tsx` | troca de senha |
| `src/app/admin/usuarios/page.tsx`, `actions.ts`, `create-user-form.tsx`, `deactivate-button.tsx` | administração de usuários |
| `src/app/forbidden.tsx` | página "Acesso negado" (403) |
| `src/components/ui/*` | componentes no estilo shadcn/ui |
| `tests/helpers/test-db.ts` | PGlite em memória + migrações + fábrica de usuários |
| `tests/helpers/fake-clock.ts` | relógio controlável |
| `tests/helpers/next-mocks.ts` | mocks de `next/navigation`, `next/cache` e `@/auth` |
| `Dockerfile`, `.dockerignore` | imagem multi-stage `node:22-bookworm-slim`, usuário não root |
| `.github/workflows/ci.yml` | CI em `pull_request` |
| `.github/workflows/publish.yml` | verificação + imagem no GHCR em `push` na `main` |
| `.env.example` | todas as variáveis, valores fictícios |
| `README.md` | arquitetura, comandos, variáveis, regras de segurança, implantação |

## Tarefas

### - [x] 1. Estrutura base Next.js na raiz e `yarn verify`

**Objetivo:** criar à mão a aplicação Next.js 16 mínima com lint, typecheck, Vitest e build
encadeados em `yarn verify`.

**Arquivos:** `package.json`, `yarn.lock`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`,
`postcss.config.mjs`, `vitest.config.ts`, `src/app/layout.tsx`, `src/app/globals.css`,
`src/app/page.tsx` (provisório: título "Controle de acesso"), `src/lib/utils.ts`,
`tests/smoke.test.ts`.

**Passos:**
1. Escrever `package.json` com `"name": "do-ticket-ao-deploy"`, `"private": true`,
   `"packageManager": "yarn@1.22.22"`, `"engines": { "node": ">=22.12.0 <23" }` e scripts:
   - `dev`: `next dev`; `build`: `next build`; `start`: `next start`
   - `lint`: `eslint .`
   - `typecheck`: `next typegen && tsc --noEmit`
   - `test`: `vitest run`
   - `verify`: `yarn lint && yarn typecheck && yarn test && yarn build`
2. `source ~/.nvm/nvm.sh && yarn add --exact next@16.4.6 react@19.3.1 react-dom@19.3.1 clsx@2.1.1 tailwind-merge@3.7.1 class-variance-authority@0.7.1 server-only@0.0.1`
3. `source ~/.nvm/nvm.sh && yarn add --dev --exact typescript@5.9.3 @types/node@22.20.5 @types/react@19.3.1 @types/react-dom@19.3.0 eslint@9.39.5 eslint-config-next@16.4.6 tailwindcss@4.3.5 @tailwindcss/postcss@4.3.5 vitest@5.1.1 vite-tsconfig-paths@6.1.1`
4. `tsconfig.json`: `strict`, `noUncheckedIndexedAccess`, `moduleResolution: "bundler"`,
   `jsx: "react-jsx"` (ou o que o `next typegen`/`next build` reescrever), plugin `next`,
   `paths: { "@/*": ["./src/*"] }`, `include` com `next-env.d.ts`, `src`, `tests`, `scripts/**/*.ts`,
   `*.config.ts`, `.next/types/**/*.ts`; `exclude`: `node_modules`, `.next`, `docs`, `.claude`.
5. `globals.css` com `@import "tailwindcss";`. `layout.tsx` com `<html lang="pt-BR">`.
6. `vitest.config.ts`: `environment: 'node'`, plugin `vite-tsconfig-paths`, alias de
   `server-only` para um arquivo vazio (`tests/helpers/empty-module.ts`), `include: ['tests/**/*.test.ts']`,
   `testTimeout: 20000` (argon2 + PGlite).
7. `eslint.config.mjs` com `globalIgnores` para `.next/**`, `drizzle/meta/**`, `coverage/**`,
   `.claude/**`, `docs/**`.

**Testes:** `tests/smoke.test.ts` — "cn combina classes e resolve conflito do Tailwind":
`cn('p-2', 'p-4')` resulta em `'p-4'`.

**Pronto quando:** `source ~/.nvm/nvm.sh && yarn verify` termina com código 0, mostra
`1 passed` no Vitest e `Compiled successfully` / rota `/` no `next build`.

### - [x] 2. Configuração de segurança, ambiente e relógio

**Objetivo:** centralizar as constantes de segurança e validar as variáveis de ambiente com falha
explícita em produção.

**Arquivos:** `src/server/security-config.ts`, `src/server/env.ts`, `src/server/clock.ts`,
`tests/helpers/fake-clock.ts`, `tests/server/env.test.ts`, `tests/server/security-config.test.ts`.

**Conteúdo:**
- `security-config.ts`: `MAX_FAILED_ATTEMPTS = 5`, `LOCKOUT_DURATION_MS = 15 * 60_000`,
  `SESSION_IDLE_SECONDS = 30 * 60`, `SESSION_ABSOLUTE_MS = 8 * 60 * 60_000`,
  `PASSWORD_MIN_LENGTH = 12`, `PASSWORD_MAX_LENGTH = 128`, `NAME_MAX_LENGTH = 100`,
  `ARGON2_OPTIONS = { algorithm: Algorithm.Argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 }`
  (conferir o enum `Algorithm` nos tipos de `@node-rs/argon2`).
- `env.ts`: `loadEnv(source = process.env)` com Zod devolvendo
  `{ nodeEnv, databaseUrl?, authSecret?, pgliteDataDir }` (lido de `PGLITE_DATA_DIR`). Se `NODE_ENV === 'production'` e
  falta `DATABASE_URL` ou `AUTH_SECRET`, lança `Error` com mensagem que cita o nome da variável
  ausente (nunca o valor). `pgliteDataDir` padrão `.data/pglite`.
- `clock.ts`: `type Clock = { now(): Date }`, `systemClock`.

**Testes:**
- `env.test.ts`
  - "produção sem DATABASE_URL lança erro citando DATABASE_URL".
  - "produção sem AUTH_SECRET lança erro citando AUTH_SECRET".
  - "produção com as duas variáveis devolve a configuração sem PGlite".
  - "desenvolvimento sem DATABASE_URL devolve databaseUrl indefinido (usa PGlite)".
  - "a mensagem de erro não contém valores de outras variáveis".
- `security-config.test.ts` — "constantes têm os valores da descrição" (5, 15 min, 30 min, 8 h,
  12, 128, argon2 19456/2/1).

**Pronto quando:** `yarn test tests/server` verde com os 6 casos; `yarn verify` verde.

### - [x] 3. Esquema do banco, migração e conexão (PostgreSQL/PGlite)

**Objetivo:** criar as tabelas `users` e `login_attempts` por migração versionada e um módulo único
de conexão que escolhe o driver pelo ambiente.

**Instalação:** `yarn add --exact drizzle-orm@0.45.4 @electric-sql/pglite@0.6.0 postgres@4.1.1`
e `yarn add --dev --exact drizzle-kit@0.31.11`.

**Arquivos:** `drizzle.config.ts`, `src/server/db/schema.ts`, `src/server/db/index.ts`,
`src/server/db/migrate.ts`, `drizzle/0000_*.sql` + `drizzle/meta/*` (gerados),
`tests/helpers/test-db.ts`, `tests/server/db/schema.test.ts`; script `db:generate`
(`drizzle-kit generate`) no `package.json`; `next.config.ts` ganha `serverExternalPackages`.

**Conteúdo:**
- `schema.ts`: `pgEnum('user_role', ['admin', 'member'])`; `users` com `id uuid pk defaultRandom`,
  `name text not null`, `email text not null unique`, `password_hash text not null`,
  `role user_role not null`, `active boolean not null default true`,
  `must_change_password boolean not null default true`, `session_version integer not null default 1`,
  `created_at`/`updated_at timestamptz not null default now()`, `deactivated_at timestamptz null`;
  `login_attempts` com `email text pk`, `failed_count integer not null default 0`,
  `locked_until timestamptz null`, `last_failed_at timestamptz null`. Adicionar `CHECK
  (email = lower(trim(email)))` nas duas tabelas.
- `index.ts` (`server-only`): `getDb()` memoizado. Com `DATABASE_URL`: `drizzle-orm/postgres-js`.
  Sem ela e fora de produção: `drizzle-orm/pglite` com `new PGlite(env.pgliteDataDir)`. Em produção
  sem `DATABASE_URL`: `loadEnv()` já lança. Exporta `type Db` comum aos dois drivers (usar
  `PgDatabase<…>` ou união; conferir nos tipos do Drizzle 0.45).
- `migrate.ts`: `runMigrations(db, driver)` chamando o `migrate` de `drizzle-orm/pglite/migrator`
  ou `drizzle-orm/postgres-js/migrator` com `migrationsFolder` resolvido a partir de
  `process.cwd()` + `drizzle`.
- `test-db.ts`: `createTestDb()` → PGlite em memória (`new PGlite()`), aplica as migrações e
  devolve `{ db, close }`; `insertUser(db, overrides)` com hash real gerado uma vez por suíte (a
  partir da tarefa 5).
- Gerar a migração: `source ~/.nvm/nvm.sh && yarn db:generate` (não precisa de banco).

**Testes (`schema.test.ts`):**
- "migrações aplicam em banco vazio e criam users e login_attempts".
- "users.email é único" (segundo insert com mesmo e-mail falha).
- "padrões de users: active=true, must_change_password=true, session_version=1, deactivated_at nulo".
- "role só aceita admin ou member" (insert com `'owner'` via SQL cru falha).
- "e-mail fora do formato normalizado é recusado pelo CHECK".

**Pronto quando:** `drizzle/` contém uma migração `0000_*.sql`; `yarn test tests/server/db` verde
com 5 casos; `yarn verify` verde.

### - [x] 4. Política de senha e schemas Zod

**Objetivo:** concentrar validação de entrada (RNF-2, RNF-5) em schemas reutilizados por
formulários, serviços e seed.

**Instalação:** `yarn add --exact zod@4.6.7`.

**Arquivos:** `src/lib/validation.ts`, `tests/lib/validation.test.ts`.

**Conteúdo:**
- `normalizeEmail(s) = s.trim().toLowerCase()`.
- `emailSchema` (trim + lowercase + `z.email()`, máx. 254), `nameSchema` (trim, 1..100),
  `roleSchema` (`'admin' | 'member'`), `passwordSchema` (12..128, sem regras de composição).
- `passwordNotEqualEmail(password, email)` comparando sem diferenciar maiúsculas e sem espaços nas
  pontas.
- `loginSchema` ({ email, password: string 1..128 } — no login não se aplica política, só limite
  de tamanho), `createUserSchema` ({ name, email, role, password } + refine senha ≠ e-mail),
  `changePasswordSchema` ({ currentPassword, newPassword, confirmPassword } + refine nova =
  confirmação, nova ≠ atual), `seedAdminSchema` ({ ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD }).
- Mensagens em pt-BR: "Informe um e-mail válido.", "A senha deve ter entre 12 e 128 caracteres.",
  "A senha não pode ser igual ao e-mail.", "A confirmação não confere com a nova senha.",
  "A nova senha deve ser diferente da atual.", "Informe um nome de 1 a 100 caracteres.",
  "Perfil inválido.".
- `fieldErrors(zodError)` → `Record<string, string>` para os formulários.

**Testes (`validation.test.ts`):**
- "normaliza e-mail com espaços e maiúsculas".
- "senha com 11 caracteres é recusada; com 12 é aceita".
- "senha com 128 é aceita; com 129 é recusada".
- "senha só com letras minúsculas é aceita (sem regra de composição)".
- "senha igual ao e-mail (ignorando caixa) é recusada no cadastro".
- "nome vazio ou com 101 caracteres é recusado".
- "perfil fora de admin|member é recusado".
- "troca: confirmação diferente é recusada com erro no campo confirmPassword".
- "troca: nova igual à atual é recusada".

**Pronto quando:** `yarn test tests/lib` verde com 9 casos; `yarn verify` verde.

### - [x] 5. Hash de senha argon2id

**Objetivo:** gerar e verificar hashes argon2id com os parâmetros do RNF-1 e oferecer verificação
contra hash fictício para equalizar tempo.

**Instalação:** `yarn add --exact @node-rs/argon2@2.2.2`.

**Arquivos:** `src/server/auth/password.ts`, `tests/server/auth/password.test.ts`.

**Conteúdo:** `hashPassword(plain)` com `ARGON2_OPTIONS`; `verifyPassword(hash, plain)` que
devolve `false` (nunca lança) para hash malformado; `DUMMY_PASSWORD_HASH` constante gerada uma vez
pelo executor com os mesmos parâmetros a partir de uma string aleatória descartada;
`verifyAgainstDummy(plain)` que roda a verificação e devolve sempre `false`.

**Testes:**
- "hash começa com $argon2id$v=19$m=19456,t=2,p=1$".
- "hash não contém a senha em texto puro".
- "verifyPassword aceita a senha correta e recusa a errada".
- "dois hashes da mesma senha são diferentes (salt)".
- "verifyAgainstDummy devolve false e DUMMY_PASSWORD_HASH usa os mesmos parâmetros".
- "verifyPassword com hash malformado devolve false".

**Pronto quando:** `yarn test tests/server/auth/password.test.ts` verde com 6 casos; `yarn verify` verde.

### - [x] 6. Serviço de autenticação com bloqueio por tentativas

**Objetivo:** implementar `authenticate()` puro e testável com as regras de RF-1, RF-2 e RF-3.

**Arquivos:** `src/server/auth/auth-service.ts`, `src/server/auth/errors.ts`,
`tests/server/auth/auth-service.test.ts`.

**Contrato:**
```ts
authenticate(deps: { db: Db; clock: Clock }, input: { email: string; password: string }):
  Promise<
    | { ok: true; user: { id: string; role: 'admin' | 'member'; sessionVersion: number;
        mustChangePassword: boolean; name: string }; loginAt: number }
    | { ok: false; reason: 'invalid_credentials' | 'locked' }
  >
```
**Ordem (igual à descrição):** normaliza e-mail → lê `login_attempts`; se `locked_until > now`,
devolve `locked` sem verificar senha nem gravar nada; se `locked_until <= now` (bloqueio expirado),
zera `failed_count` e `locked_until` antes de seguir → busca usuário → `verifyPassword` ou
`verifyAgainstDummy` → falha, e-mail inexistente ou usuário inativo: upsert atômico
(`INSERT … ON CONFLICT (email) DO UPDATE SET failed_count = login_attempts.failed_count + 1,
last_failed_at = now`), e se o novo valor ≥ `MAX_FAILED_ATTEMPTS`, grava
`locked_until = now + LOCKOUT_DURATION_MS`; devolve `invalid_credentials` → sucesso: apaga a
linha de `login_attempts` e devolve os dados. `errors.ts`: `INVALID_CREDENTIALS_MESSAGE =
"E-mail ou senha inválidos."`, `LOCKED_OUT_MESSAGE = "Muitas tentativas. Tente novamente em alguns
minutos."`, classes `InvalidCredentialsError` (`code = 'invalid_credentials'`) e `LockedOutError`
(`code = 'locked'`) estendendo `CredentialsSignin` de `next-auth` (instalar aqui:
`yarn add --exact next-auth@5.0.0-beta.32`).

**Testes (PGlite + relógio fixo):**
- "login correto devolve id, perfil, sessionVersion, mustChangePassword e loginAt = agora" (RF-1).
- "e-mail com maiúsculas e espaços encontra o usuário" (RF-1).
- "senha errada, e-mail inexistente e usuário inativo devolvem o mesmo resultado
  { ok: false, reason: 'invalid_credentials' }" (RF-2, RF-10).
- "e-mail inexistente executa verificação de hash" (espionar `verifyAgainstDummy`, chamado 1 vez) (RF-2).
- "a 5ª falha consecutiva grava locked_until = agora + 15 min e ainda devolve invalid_credentials" (RF-3).
- "durante o bloqueio, a senha correta devolve locked" (RF-3).
- "tentativas durante o bloqueio não alteram locked_until nem failed_count" (RF-3).
- "após 15 min o login correto funciona e o registro é apagado" (RF-3).
- "após o bloqueio expirar, uma falha recomeça a contagem em 1" (RF-3).
- "sucesso antes da 5ª falha zera o contador" (4 falhas, sucesso, 4 falhas → sem bloqueio) (RF-3).
- "e-mail inexistente bloqueia na 5ª falha e devolve locked na 6ª, igual a e-mail existente" (RF-3).
- "usuário inativo com senha correta conta como falha" (RF-10).

**Pronto quando:** `yarn test tests/server/auth/auth-service.test.ts` verde com 12 casos; `yarn verify` verde.

### - [x] 7. Auth.js v5: política de sessão, configuração e provedor de credenciais

**Objetivo:** ligar o serviço ao Auth.js com sessão JWT, expiração por inatividade e absoluta, e
token mínimo.

**Arquivos:** `src/server/auth/session-policy.ts`, `src/auth.config.ts`, `src/auth.ts`,
`src/types/next-auth.d.ts`, `src/app/api/auth/[...nextauth]/route.ts`,
`tests/server/auth/session-policy.test.ts`, `tests/server/auth/authorize.test.ts`.

**Conteúdo:**
- `session-policy.ts`:
  - `evaluateSessionTimes({ loginAt, lastActivityAt }, now)` → `'ok' | 'idle' | 'absolute'`
    (`idle` se `now - lastActivityAt > SESSION_IDLE_SECONDS*1000`; `absolute` se
    `now - loginAt > SESSION_ABSOLUTE_MS`; `absolute` tem precedência).
  - `jwtCallback({ token, user }, now)`: no login (`user` presente) grava `sub/id`, `role`,
    `sessionVersion`, `mustChangePassword`, `loginAt`, `lastActivityAt = now`; nas demais
    chamadas devolve `null` se expirado, senão atualiza `lastActivityAt`. Nunca copia `email`,
    `name`, `password` ou hash para o token.
  - `sessionCallback` expõe só `user.id`, `user.role`, `user.mustChangePassword`.
- `auth.config.ts` (sem import de banco/argon2): `session: { strategy: 'jwt', maxAge:
  SESSION_IDLE_SECONDS, updateAge: 0 }`, `pages: { signIn: '/login' }`, `trustHost: true`,
  cookies com `httpOnly: true`, `sameSite: 'lax'`, `secure: process.env.NODE_ENV === 'production'`
  (o nome padrão `__Secure-` só em produção), callbacks acima com `new Date()`.
- `auth.ts`: `NextAuth({ ...authConfig, providers: [Credentials({ credentials: { email, password },
  authorize })] })`. `authorize` = `authorizeCredentials(raw, deps)` exportada à parte: valida com
  `loginSchema` (inválido → `InvalidCredentialsError`), chama `authenticate`, traduz `locked` →
  `LockedOutError` e `invalid_credentials` → `InvalidCredentialsError`, sucesso → objeto `User`.
- `next-auth.d.ts`: amplia `User`, `Session['user']` e `JWT` com os campos acima.
- Rota: `export const { GET, POST } = handlers`.

**Testes:**
- `session-policy.test.ts`
  - "sessão com 29 min sem atividade é válida; com 31 min expira por inatividade" (RF-4).
  - "sessão ativa a cada 10 min expira após 8 h do login" (RF-4).
  - "jwtCallback no login grava apenas id, role, sessionVersion, mustChangePassword, loginAt e
    lastActivityAt" (RNF-3).
  - "jwtCallback devolve null para token expirado e renova lastActivityAt para token válido" (RF-4).
  - "authConfig usa estratégia jwt, maxAge de 30 min, updateAge 0 e cookie httpOnly/lax" (RNF-3).
- `authorize.test.ts` (PGlite)
  - "credenciais válidas devolvem User sem senha nem hash" (RF-1, RNF-1).
  - "senha errada, e-mail inexistente e inativo lançam InvalidCredentialsError com o mesmo code" (RF-2).
  - "bloqueado lança LockedOutError com code 'locked'" (RF-3).
  - "entrada que não passa no loginSchema lança InvalidCredentialsError" (RNF-5).

**Pronto quando:** os 9 casos verdes; `yarn verify` verde (o build compila `/api/auth/[...nextauth]`).

### - [ ] 8. Guardas de autorização no servidor

**Objetivo:** implementar `requireUser()` e `requireAdmin()` que revalidam no banco a cada
requisição (RNF-4).

**Arquivos:** `src/server/auth/access.ts`, `src/server/auth/guards.ts`, `src/app/forbidden.tsx`,
`next.config.ts` (`experimental.authInterrupts`), `tests/helpers/next-mocks.ts`,
`tests/server/auth/access.test.ts`, `tests/server/auth/guards.test.ts`.

**Conteúdo:**
- `access.ts`: `evaluateAccess({ session, dbUser, need: 'user' | 'admin', allowPendingPasswordChange })`
  → `unauthenticated` se sem sessão, usuário inexistente, inativo ou `session_version` diferente;
  `must-change-password` se `must_change_password` e não permitido; `forbidden` se `need = 'admin'`
  e perfil `member`; senão `ok`.
- `guards.ts` (`server-only`): `requireUser({ allowPendingPasswordChange = false } = {})` e
  `requireAdmin()`; ambos chamam `auth()`, buscam o usuário por id com projeção sem
  `password_hash` e traduzem: `unauthenticated` → `redirect('/login')`; `must-change-password` →
  `redirect('/trocar-senha')`; `forbidden` → `forbidden()`. Devolvem `CurrentUser`
  `{ id, name, email, role, mustChangePassword, sessionVersion }`. `requireAdmin` também aplica a
  regra de troca pendente.
- `forbidden.tsx`: título "Acesso negado", texto "Você não tem permissão para acessar esta página."
  e link "Voltar ao painel".
- `next-mocks.ts`: `vi.mock('next/navigation')` com `redirect` e `forbidden` lançando erros
  identificáveis (`RedirectError(url)`, `ForbiddenError`), `vi.mock('next/cache')`, e
  `vi.mock('@/auth')` com `auth`, `signIn` e `signOut` controláveis; `vi.mock('@/server/db')` para
  devolver o banco de teste.

**Testes:**
- `access.test.ts`: "sem sessão → unauthenticated"; "usuário inativo → unauthenticated" (RF-10);
  "session_version divergente → unauthenticated" (RF-10, RF-12); "troca pendente → must-change-password"
  (RF-11); "troca pendente permitida na tela de troca → ok" (RF-11); "member pedindo admin →
  forbidden" (RF-6, RF-7); "admin pedindo admin → ok" (RF-6).
- `guards.test.ts` (PGlite + mocks): "requireUser redireciona para /login quando o usuário foi
  desativado depois do login" (RF-10, RNF-4); "requireUser redireciona para /trocar-senha com troca
  pendente" (RF-11); "requireAdmin chama forbidden() para member" (RF-7); "requireAdmin devolve o
  admin atual sem password_hash" (RF-9, RNF-1).

**Pronto quando:** 11 casos verdes; `yarn verify` verde.

### - [ ] 9. Serviço de usuários: cadastrar, listar, desativar

**Objetivo:** implementar as regras de RF-8, RF-9 e RF-10 sem dependência de Next.

**Arquivos:** `src/server/users/user-service.ts`, `tests/server/users/user-service.test.ts`.

**Contrato:**
- `createUser(db, input: CreateUserInput)` → `{ ok: true, id } | { ok: false, fieldErrors }`;
  normaliza e-mail, aplica `createUserSchema`, hash argon2id, `must_change_password = true`,
  `active = true`; e-mail duplicado (checagem + captura do erro de unicidade `23505`) →
  `fieldErrors.email = "Já existe um usuário com este e-mail."`.
- `listUsers(db)` → `{ id, name, email, role, active, createdAt }[]` ordenado por `createdAt`,
  com `select` explícito sem `password_hash`.
- `deactivateUser(db, clock, { actorId, targetId })` → `{ ok: true } | { ok: false, error }`; em
  transação: recusa `actorId === targetId` ("Você não pode desativar a sua própria conta."), recusa
  se o alvo é o último admin ativo ("Não é possível desativar o último administrador ativo."),
  recusa alvo inexistente ou já inativo ("Usuário não encontrado ou já desativado."); senão
  `active = false`, `deactivated_at = now`, `updated_at = now`, `session_version + 1`.

**Testes:**
- "cadastra usuário ativo, com troca obrigatória e senha em hash argon2id" (RF-8, RNF-1).
- "e-mail duplicado (com outra caixa) é recusado com mensagem clara" (RF-8).
- "entrada inválida devolve erros por campo e não grava" (RNF-5).
- "listagem traz nome, e-mail, perfil, situação e data, sem nenhum campo de senha" (RF-9).
- "desativação grava active=false, deactivated_at e incrementa session_version" (RF-10).
- "usuário desativado não consegue autenticar (invalid_credentials)" (RF-10, integra com `authenticate`).
- "admin não desativa a si mesmo" (RF-10).
- "não desativa o último admin ativo" (com 2 admins, o segundo também tentando desativar o primeiro
  depois que um já foi desativado) (RF-10).
- "não existe operação de exclusão: a linha continua no banco" (RF-10).

**Pronto quando:** 9 casos verdes; `yarn verify` verde.

### - [ ] 10. Serviço de troca de senha

**Objetivo:** implementar RF-12 com revogação de sessões.

**Arquivos:** `src/server/users/password-change-service.ts`,
`tests/server/users/password-change-service.test.ts`.

**Contrato:** `changePassword(db, clock, { userId, currentPassword, newPassword, confirmPassword })`
→ `{ ok: true } | { ok: false, fieldErrors }`. Aplica `changePasswordSchema` e
`passwordNotEqualEmail`; verifica a senha atual (errada → `fieldErrors.currentPassword = "Senha
atual incorreta."`); grava novo hash, `must_change_password = false`, `session_version + 1`,
`updated_at = now`.

**Testes:**
- "troca válida grava novo hash, limpa must_change_password e incrementa session_version" (RF-12).
- "senha atual errada é recusada e nada muda" (RF-12).
- "nova senha fora da política (11 caracteres) é recusada" (RF-12, RNF-2).
- "nova igual à atual é recusada" (RF-12).
- "confirmação diferente é recusada" (RF-12).
- "nova igual ao e-mail é recusada" (RNF-2).
- "após a troca, a senha antiga não autentica e a nova autentica" (RF-12).

**Pronto quando:** 7 casos verdes; `yarn verify` verde.

### - [ ] 11. Primeiro administrador (`yarn db:seed-admin`)

**Objetivo:** criar o primeiro admin de forma idempotente a partir de variáveis de ambiente (RF-13).

**Instalação:** `yarn add --dev --exact tsx@4.23.15`.

**Arquivos:** `src/server/users/seed-admin.ts`, `scripts/seed-admin.ts`,
`package.json` (`"db:seed-admin": "tsx scripts/seed-admin.ts"`),
`tests/server/users/seed-admin.test.ts`.

**Conteúdo:** `seedAdmin(db, env)` → `{ status: 'created' | 'exists' } | { status: 'invalid',
errors }`; valida com `seedAdminSchema` (inclui RNF-2 e senha ≠ e-mail); se o e-mail normalizado
já existe, não altera nada; senão cria `role = 'admin'`, `must_change_password = true`. O CLI usa
`getDb()` + `runMigrations` (para funcionar em banco novo), imprime "Administrador criado: <email>"
ou "Já existe usuário com este e-mail; nada foi alterado." e, sem variáveis, termina com código 1 e
"Defina ADMIN_EMAIL, ADMIN_NAME e ADMIN_PASSWORD." — nunca imprime a senha.

**Testes:**
- "cria admin com troca obrigatória e hash argon2id" (RF-13, RNF-1).
- "segunda execução com o mesmo e-mail devolve exists e não altera nome, hash nem perfil" (RF-13).
- "variáveis ausentes devolvem invalid citando os nomes" (RF-13).
- "senha do admin fora da política é recusada" (RNF-2).

**Pronto quando:** 4 casos verdes; `ADMIN_EMAIL=admin@exemplo.com ADMIN_NAME=Admin
ADMIN_PASSWORD='senha-provisoria-123' PGLITE_DATA_DIR=.data/seed-check yarn db:seed-admin` roda
duas vezes (1ª "Administrador criado", 2ª "nada foi alterado"); depois `rm -rf .data/seed-check`
(`.data/` é ignorado pelo Git); `yarn verify` verde.

### - [ ] 12. Proxy otimista, cabeçalhos de segurança e `/api/health`

**Objetivo:** redirecionamentos otimistas sem banco, cabeçalhos do RNF-6 e verificação de vida
do RNF-9.

**Arquivos:** `src/server/auth/proxy-decision.ts`, `src/proxy.ts`, `next.config.ts` (`headers()`),
`src/app/api/health/route.ts`, `tests/server/auth/proxy-decision.test.ts`,
`tests/app/security-headers.test.ts`, `tests/app/health.test.ts`.

**Conteúdo:**
- `decideProxyRedirect({ pathname, hasSession })` → `'/login' | '/painel' | null`: sem sessão e
  rota protegida (`/painel`, `/trocar-senha`, `/admin/**`) → `/login`; com sessão em `/login` →
  `/painel`; públicas (`/login`, `/api/auth/**`, `/api/health`, estáticos) → `null`.
- `proxy.ts`: `const { auth } = NextAuth(authConfig); export default auth((req) => …)` usando
  `decideProxyRedirect`; `config.matcher` exclui `_next/static`, `_next/image`, `favicon.ico`.
  Não importa `@/server/db` nem `@/auth` (conferir no Next 16.4.6 o nome do export exigido em
  `proxy.ts`: `proxy` nomeado ou `default`).
- `next.config.ts`: `headers()` para `/:path*` com `X-Frame-Options: DENY`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` e, só com
  `NODE_ENV === 'production'`, `Strict-Transport-Security: max-age=63072000; includeSubDomains`.
  Extrair a lista para `securityHeaders(nodeEnv)` exportada para teste.
- `api/health/route.ts`: `export const dynamic = 'force-dynamic'`; `GET` → `Response.json({ status: 'ok' })`.

**Testes:**
- `proxy-decision.test.ts`: "sem sessão em /painel vai para /login"; "sem sessão em
  /admin/usuarios vai para /login"; "com sessão em /login vai para /painel"; "/api/health e
  /api/auth/* nunca redirecionam" (RF-4, RNF-4, RNF-9).
- `security-headers.test.ts`: "produção inclui os quatro cabeçalhos com HSTS"; "desenvolvimento
  inclui os três sem HSTS" (RNF-6).
- `health.test.ts`: "GET devolve 200 e corpo exatamente {status:'ok'}" (RNF-9).
- Estático: `grep -L "server/db" src/proxy.ts` (o proxy não importa o banco).

**Pronto quando:** 7 casos verdes; `yarn verify` verde e a saída do build lista `ƒ Proxy`
(ou `Middleware`) e `/api/health`.

### - [ ] 13. Componentes de interface e tela de login

**Objetivo:** criar a base visual no estilo shadcn/ui e a tela `/login` com mensagens do RF-2/RF-3.

**Arquivos:** `src/components/ui/{button,input,label,card,alert}.tsx`, `src/app/page.tsx`
(redireciona: sessão → `/painel`, senão `/login`), `src/app/login/page.tsx`,
`src/app/login/login-form.tsx` (client, `useActionState`), `src/app/login/actions.ts`,
`tests/app/login-action.test.ts`.

**Conteúdo:** `loginAction(prevState, formData)` (`'use server'`): lê e-mail/senha, chama
`signIn('credentials', { email, password, redirectTo: '/painel' })`; captura
`InvalidCredentialsError` → `{ error: INVALID_CREDENTIALS_MESSAGE }`, `LockedOutError` →
`{ error: LOCKED_OUT_MESSAGE }`, qualquer outro `AuthError` → mensagem neutra; relança erros de
redirect do Next (`unstable_rethrow` ou `isRedirectError`, conferir no Next 16). O estado nunca
devolve a senha; devolve o e-mail digitado só para repreencher o campo. O redirecionamento pós-login
para `/painel` leva à troca de senha via `requireUser` quando pendente (RF-1, RF-11). Formulário
com rótulos "E-mail" e "Senha", botão "Entrar", `autoComplete` adequado.

**Testes (`login-action.test.ts`, `signIn` mockado lançando os erros):**
- "senha errada, e-mail inexistente e usuário desativado produzem estados idênticos" (RF-2).
- "bloqueio produz 'Muitas tentativas. Tente novamente em alguns minutos.'" (RF-3).
- "estado devolvido não contém a senha digitada" (RNF-1).
- "sucesso relança o redirect para /painel" (RF-1).

**Pronto quando:** 4 casos verdes; `yarn verify` verde com `/login` no build.

### - [ ] 14. Painel, "Sair" e troca de senha

**Objetivo:** entregar `/painel`, o logout e `/trocar-senha` com bloqueio de navegação enquanto a
troca estiver pendente.

**Arquivos:** `src/app/painel/page.tsx`, `src/app/actions/sign-out.ts`,
`src/components/sign-out-button.tsx`, `src/app/trocar-senha/page.tsx`,
`src/app/trocar-senha/actions.ts`, `src/app/trocar-senha/change-password-form.tsx`,
`tests/app/sign-out-action.test.ts`, `tests/app/change-password-action.test.ts`.

**Conteúdo:**
- `/painel`: `const user = await requireUser()` na primeira linha; "Olá, <nome>", perfil
  ("Administrador"/"Membro"), link "Administração de usuários" só para admin, botão "Sair".
- `signOutAction`: `signOut({ redirectTo: '/login' })` (não exige guarda: sair é sempre permitido).
- `/trocar-senha`: `requireUser({ allowPendingPasswordChange: true })`; aviso "Defina uma nova
  senha para continuar." quando pendente; campos "Senha atual", "Nova senha", "Confirmar nova
  senha"; botão "Sair" disponível.
- `changePasswordAction`: `requireUser({ allowPendingPasswordChange: true })` → `changePassword`
  → em sucesso `signOut({ redirectTo: '/login?senha-alterada=1' })`; `/login` mostra "Senha
  alterada. Entre com a nova senha." quando o parâmetro existir.

**Testes:**
- `sign-out-action.test.ts`: "Sair chama signOut com redirectTo /login" (RF-5).
- `change-password-action.test.ts` (PGlite + mocks):
  - "sem sessão é redirecionado para /login e nada muda" (RNF-4).
  - "erro de validação devolve fieldErrors e não chama signOut" (RF-12, RNF-5).
  - "troca válida incrementa session_version e chama signOut para /login" (RF-12).
  - "sessão antiga é recusada por requireUser após a troca" (RF-12, RNF-4).
- Em `guards.test.ts` (acrescentar): "usuário com troca pendente é redirecionado para
  /trocar-senha ao abrir /painel e /admin/usuarios" (RF-11).

**Pronto quando:** 6 casos novos verdes; `yarn verify` verde com `/painel` e `/trocar-senha` no build.

### - [ ] 15. Administração de usuários

**Objetivo:** entregar `/admin/usuarios` (lista, cadastro e desativação com confirmação) com
recusa no servidor para `member`.

**Arquivos:** `src/app/admin/usuarios/page.tsx`, `src/app/admin/usuarios/actions.ts`,
`src/app/admin/usuarios/create-user-form.tsx`, `src/app/admin/usuarios/deactivate-button.tsx`,
`tests/app/admin-actions.test.ts`, `tests/app/admin-page.test.ts`.

**Conteúdo:**
- Página: `const admin = await requireAdmin()` na primeira linha; tabela com Nome, E-mail, Perfil,
  Situação ("Ativo"/"Desativado"), "Cadastrado em" (`dd/MM/yyyy` com `Intl.DateTimeFormat('pt-BR',
  { timeZone: 'America/Sao_Paulo' })`); formulário "Cadastrar usuário" (Nome, E-mail, Perfil,
  Senha provisória); botão "Desativar" com confirmação (`window.confirm("Desativar <nome>? A pessoa
  não conseguirá mais entrar.")`) oculto para o próprio admin e para inativos.
- `createUserAction(prev, formData)`: `requireAdmin()` → `createUser` → em sucesso
  `revalidatePath('/admin/usuarios')` e `{ ok: true, message: "Usuário cadastrado." }`.
- `deactivateUserAction(prev, formData)`: `requireAdmin()` → `deactivateUser(db, clock, {
  actorId: admin.id, targetId })` (`targetId` validado como uuid com Zod) → `revalidatePath`.

**Testes:**
- `admin-actions.test.ts` (PGlite + mocks):
  - "member chamando createUserAction recebe forbidden e nada é gravado" (RF-7).
  - "member chamando deactivateUserAction recebe forbidden e o alvo continua ativo" (RF-7).
  - "sem sessão, as duas ações redirecionam para /login" (RNF-4).
  - "admin cadastra usuário pela ação" (RF-8).
  - "admin recebe erro claro para e-mail duplicado" (RF-8).
  - "admin desativa member e a sessão do member deixa de valer em requireUser" (RF-10).
  - "admin tentando se desativar recebe a mensagem de erro" (RF-10).
  - "targetId que não é uuid é recusado pela validação" (RNF-5).
- `admin-page.test.ts`: "a página chama requireAdmin e member recebe forbidden (403)" (RF-7);
  "o HTML renderizado para o admin não contém password_hash nem $argon2id$" (RF-9) — renderizar
  o componente de servidor com `renderToStaticMarkup` de `react-dom/server` após `await Page()`.

**Pronto quando:** 10 casos verdes; `yarn verify` verde com `/admin/usuarios` no build.

### - [ ] 16. Inicialização: ambiente, migrações e seed opcional

**Objetivo:** falhar cedo em produção sem configuração e aplicar migrações antes de atender
requisições (RNF-7, publicação).

**Arquivos:** `src/instrumentation.ts`, `src/server/startup.ts`, `tests/server/startup.test.ts`.

**Conteúdo:**
- `startup.ts`: `runStartup({ env = process.env, getDb, runMigrations, seedAdmin, log })`:
  `loadEnv(env)` (lança em produção sem `DATABASE_URL`/`AUTH_SECRET`), `runMigrations`, e
  `seedAdmin` somente se as três `ADMIN_*` estiverem definidas (loga só "Administrador criado" ou
  "já existe", nunca senha). Nada roda durante `next build` (`NEXT_PHASE ===
  'phase-production-build'` → retorna sem fazer nada).
- `instrumentation.ts`: `export async function register() { if (process.env.NEXT_RUNTIME ===
  'nodejs') { const { runStartup } = await import('./server/startup'); await runStartup(); } }`.

**Testes:**
- "produção sem DATABASE_URL lança e não chama runMigrations" (RNF-7).
- "produção sem AUTH_SECRET lança" (RNF-7).
- "desenvolvimento sem DATABASE_URL usa PGlite e aplica migrações" (RNF-7).
- "seed só roda com as três ADMIN_* definidas" (RF-13).
- "fase de build não executa nada" (RNF-8).

**Pronto quando:** 5 casos verdes; `yarn verify` verde (o build não exige `DATABASE_URL` nem
`AUTH_SECRET`).

### - [ ] 17. Publicação: Dockerfile e workflows do GitHub Actions

**Objetivo:** CI em pull request e publicação da imagem no GHCR ao entrar na `main` (RF-14).

**Arquivos:** `Dockerfile`, `.dockerignore`, `.github/workflows/ci.yml`,
`.github/workflows/publish.yml`, `tests/publishing/publishing.test.ts`.

**`Dockerfile` (multi-stage, `node:22-bookworm-slim`):**
1. `deps`: `COPY package.json yarn.lock ./` → `yarn install --frozen-lockfile`.
2. `builder`: copia o código, `ENV NEXT_TELEMETRY_DISABLED=1`, `yarn build`.
3. `runner`: `ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0`; copia
   `.next/standalone`, `.next/static` (para `.next/static`), `public/` se existir e `drizzle/`
   (migrações lidas pela instrumentação); `USER node` (uid 1000, já existe na imagem);
   `EXPOSE 3000`; `HEALTHCHECK` com `node -e "fetch('http://127.0.0.1:3000/api/health')…"`;
   `CMD ["node", "server.js"]`. Sem `ENV` de segredo.
- `.dockerignore`: `node_modules`, `.next`, `.git`, `.data`, `.env*` (exceto `.env.example`),
  `docs`, `.claude`, `coverage`.

**`ci.yml`:** `on: pull_request` (branches `main`); `permissions: contents: read`;
`concurrency` por ref com `cancel-in-progress: true`; job `verify` em `ubuntu-latest`:
`actions/checkout@v7`, `actions/setup-node@v7` com `node-version-file: .nvmrc` e `cache: yarn`,
`yarn install --frozen-lockfile`, `yarn verify`. Sem segredos.

**`publish.yml`:** `on: push` em `branches: [main]`; `permissions: contents: read, packages: write`;
`concurrency: publish-main` sem cancelamento; job `verify` igual ao CI; job `image` com
`needs: verify`: `actions/checkout@v7`, `docker/setup-buildx-action@v4`, `docker/login-action@v4`
(`registry: ghcr.io`, `username: ${{ github.actor }}`, `password: ${{ secrets.GITHUB_TOKEN }}`),
`docker/metadata-action@v6` (`images: ghcr.io/${{ github.repository }}`, tags
`type=sha,format=long` e `type=raw,value=latest`; o metadata-action já converte para minúsculas),
`docker/build-push-action@v7` com `push: true`, `tags`/`labels` do metadata, cache `type=gha`.

**Testes (`publishing.test.ts`, leitura dos arquivos como texto, sem dependência nova):**
- "ci.yml roda em pull_request com yarn install --frozen-lockfile e yarn verify" (RF-14, RNF-8).
- "publish.yml roda em push na main, depende do verify e publica em ghcr.io com tag do SHA e
  latest usando GITHUB_TOKEN" (RF-14).
- "nenhum workflow tem workflow_dispatch nem segredo além de GITHUB_TOKEN" (regra 4, segredos).
- "Dockerfile usa node:22-bookworm-slim, saída standalone, copia drizzle/ e roda como USER node" (RF-14).
- "next.config.ts declara output standalone" (RF-14).

**Pronto quando:** 5 casos verdes; `yarn verify` verde. A construção da imagem **não** é executada
localmente (sem Docker); fica validada no primeiro run do `publish.yml` após o merge do dev.

### - [ ] 18. `.env.example` e `README.md`

**Objetivo:** documentar variáveis, comandos, arquitetura, segurança e implantação.

**Arquivos:** `.env.example`, `README.md`, `tests/publishing/env-example.test.ts`.

**Conteúdo:**
- `.env.example`: `DATABASE_URL=` (comentado: vazio em dev usa PGlite; obrigatório em produção),
  `AUTH_SECRET=` (gerar com `openssl rand -base64 32`), `PGLITE_DATA_DIR=.data/pglite`,
  `ADMIN_EMAIL=admin@exemplo.com`, `ADMIN_NAME=Administrador`, `ADMIN_PASSWORD=` (vazio),
  `AUTH_URL=` (opcional, atrás de proxy reverso). Nenhum valor real.
- `README.md` (pt-BR): visão geral; arquitetura (camadas, Auth.js dividido, guardas, proxy
  otimista, `session_version`); rotas; comandos (`yarn dev`, `yarn verify`, `yarn db:generate`,
  `yarn db:seed-admin`); variáveis; regras de segurança com os valores do
  `security-config.ts`; implantação (imagem no GHCR, migrações e seed opcional na inicialização,
  uma réplica por vez para migrar); limitações (fora de escopo).

**Testes (`env-example.test.ts`):**
- "toda variável lida via process.env em src/ e scripts/ aparece no .env.example" (varre os
  arquivos `.ts` por `process.env.NOME`, ignorando `NODE_ENV`, `NEXT_RUNTIME`, `NEXT_PHASE`).
- ".env.example não contém valor para AUTH_SECRET, DATABASE_URL nem ADMIN_PASSWORD".

**Pronto quando:** 2 casos verdes; `yarn verify` verde.

## Verificação final

```bash
source ~/.nvm/nvm.sh && yarn install --frozen-lockfile && yarn verify
```

`yarn verify` = `yarn lint && yarn typecheck && yarn test && yarn build` e precisa:

- **lint:** `eslint .` sem erros nem avisos novos.
- **typecheck:** `next typegen && tsc --noEmit` sem erros, TypeScript estrito.
- **testes:** Vitest com PGlite em memória, **todos os arquivos de teste passando, 0 skipped**.
  Contagem esperada pelo plano: **118 testes** (1 + 6 + 5 + 9 + 6 + 12 + 9 + 11 + 9 + 7 + 4 + 7 +
  4 + 6 + 10 + 5 + 5 + 2). Conferir o número na linha `Tests  N passed` da saída; se divergir,
  explicar no `solution-summary.md`.
- **build:** `next build` com `output: 'standalone'`, listando `/`, `/login`, `/painel`,
  `/trocar-senha`, `/admin/usuarios`, `/api/auth/[...nextauth]`, `/api/health` e o proxy, sem
  `DATABASE_URL`/`AUTH_SECRET` definidos.

Conferências adicionais antes do `solution-summary.md`:
- `git grep -nE '\$argon2id\$' -- ':!src/server/auth/password.ts' ':!tests'` vazio (nenhum hash
  fora do hash fictício).
- `git status` limpo de `.env`, `.data/`, `.next/`.
- Smoke manual opcional: `yarn db:seed-admin` com variáveis + `AUTH_SECRET=dev yarn dev`, login,
  troca obrigatória, novo login e `/admin/usuarios` (registrar resultado no resumo).

## Publicação

- **`ci.yml`** em `pull_request` para a `main`: `yarn install --frozen-lockfile` + `yarn verify`.
- **`publish.yml`** em `push` na `main`: mesmo `verify`; se verde, constrói o `Dockerfile` e
  publica `ghcr.io/<owner>/<repo>:<sha>` e `:latest` com o `GITHUB_TOKEN`.
- Na execução, o contêiner valida o ambiente, aplica as migrações pendentes, cria o primeiro admin
  se as `ADMIN_*` estiverem definidas e sobe o servidor. `DATABASE_URL` e `AUTH_SECRET` são
  configurados na plataforma de execução.
- **O merge é do dev (etapa 6).** Nenhum agente faz push, abre merge, cria tag ou dispara workflow;
  o repositório local não tem remoto e o primeiro run real acontece quando o dev publicar.

## Premissas

1. **TypeScript 5.9.3 e ESLint 9.39.5, não as `latest`.** O registro mostra TypeScript 7.0.2 e
   ESLint 10.15.0, mas `typescript-eslint` 8.74 (usado pelo `eslint-config-next` 16.4.6) aceita
   TypeScript `<6.1.0` e `eslint-plugin-react` aceita ESLint até `^9.7`. Escolhida a combinação
   compatível.
2. **`next-auth@5.0.0-beta.32`.** A stack pede `next-auth@5`, que só existe como `beta` no
   registro; a versão é fixada exata para evitar mudança de API entre betas.
3. **`@types/node` na linha 22** (22.20.5) para casar com o runtime Node 22, e não a 26.x `latest`.
4. **Driver de produção `postgres` (postgres-js) 4.1.1**, entre as duas opções da descrição, por
   ter migrator próprio no Drizzle e nenhuma dependência nativa.
5. **Estrutura criada à mão** em vez de `create-next-app`/CLI do shadcn, porque a raiz não está
   vazia e as CLIs instalam versões não fixadas.
6. **Código em `src/`** para separar a aplicação de `scripts/`, `docs/` e `.claude/`.
7. **Ações do GitHub nos majors atuais** (`checkout@v7`, `setup-node@v7`, `setup-buildx@v4`,
   `login@v4`, `metadata@v6`, `build-push@v7`), conferidos por `git ls-remote` em 2026-11-24.
8. **Tag do SHA em formato longo** (`type=sha,format=long`), para corresponder exatamente ao commit.
9. **Data de cadastro exibida no fuso `America/Sao_Paulo`**, formato `dd/MM/yyyy`.
10. **Login não aplica a política de tamanho mínimo** (só limite de 128 caracteres), para não
    revelar a política nem dar mensagem diferente da neutra; a política vale para cadastro, troca
    e seed.
11. **Confirmação de desativação com `window.confirm`**, suficiente para "ação de desativar com
    confirmação" sem componente de diálogo extra.
12. **Contagem de 118 testes** é a soma do plano; o executor pode dividir ou juntar casos desde que
    cada caso nomeado continue coberto, registrando a diferença.

## Ajustes sobre a descrição

1. **Claim `lastActivityAt` no token.** O RNF-3 lista id, perfil, versão de sessão, troca pendente
   e instante do login. Para tornar a expiração por inatividade (RF-4) verificável com relógio
   injetável e independente da renovação do cookie, o token também guarda `lastActivityAt`
   (timestamp, não sensível). O `session.maxAge` de 30 min com `updateAge: 0` continua como
   primeira barreira.
2. **Migrações e seed na inicialização via `instrumentation.ts`**, e não por um script separado no
   `CMD` do contêiner. A saída `standalone` não inclui `drizzle-kit` nem `tsx`; usar o migrator do
   `drizzle-orm` dentro do processo do Next garante que as dependências sejam rastreadas para a
   imagem e que as migrações rodem antes de atender requisições. O efeito descrito (migrar antes
   de servir) é mantido.
3. **Seed do primeiro admin também na inicialização do contêiner**, quando as três `ADMIN_*`
   estiverem definidas. A descrição prevê só `yarn db:seed-admin`, que depende de `tsx` (ausente
   na imagem) e de acesso ao banco de produção a partir de um checkout. O comando continua
   existindo e idempotente; a inicialização usa a mesma função, também idempotente. Sem as
   variáveis, a inicialização segue sem erro (o erro explicativo vale para o comando).
4. **`must_change_password` com padrão `true` no banco.** A descrição não define o padrão; `true`
   é o valor seguro, pois todos os caminhos de criação (cadastro e seed) exigem troca.
5. **CHECK de e-mail normalizado no banco**, reforçando "sempre normalizado em minúsculas" além
   da normalização no código.
6. **Lint com `eslint .`**: o Next 16 removeu `next lint`; a descrição não especifica o comando.
7. **`typecheck` precedido de `next typegen`**, porque `next-env.d.ts` está no `.gitignore` e o
   `tsc` falharia em checkout limpo (como no CI).
8. **Bloqueio expirado zera o contador na próxima tentativa** (leitura preguiçosa), sem tarefa
   agendada: cumpre o RF-3 ("o contador também zera quando o bloqueio expira") sem processo extra.
9. **"Acesso negado" via `forbidden()`** (Next `authInterrupts`), que entrega HTTP 403 real nas
   páginas; nas Server Actions o mesmo `forbidden()` interrompe a ação antes de qualquer escrita.

## Rastreabilidade

| Requisito | Tarefa(s) | Teste(s) |
|---|---|---|
| RF-1 Login | 6, 7, 13 | `auth-service`: login correto; e-mail com maiúsculas e espaços · `authorize`: credenciais válidas · `login-action`: sucesso relança redirect |
| RF-2 Mensagem neutra | 6, 7, 13 | `auth-service`: três falhas idênticas; e-mail inexistente verifica hash · `authorize`: mesmo code · `login-action`: estados idênticos |
| RF-3 Bloqueio | 2, 6, 7, 13 | `auth-service`: 5ª falha bloqueia; senha correta durante bloqueio; não prolonga; libera após 15 min; recomeça em 1; sucesso zera; e-mail inexistente igual · `authorize`: LockedOutError · `login-action`: mensagem de bloqueio |
| RF-4 Expiração | 2, 7, 12 | `session-policy`: 29/31 min; 8 h absoluto; null para expirado · `proxy-decision`: sem sessão → /login |
| RF-5 Logout | 14 | `sign-out-action`: Sair chama signOut para /login |
| RF-6 Perfis | 3, 8 | `schema`: role só admin/member · `access`: member pedindo admin; admin pedindo admin |
| RF-7 Bloqueio da administração | 8, 15 | `access`: forbidden · `guards`: requireAdmin forbidden · `admin-actions`: member em createUser/deactivateUser · `admin-page`: 403 |
| RF-8 Cadastro | 9, 15 | `user-service`: cadastra; e-mail duplicado · `admin-actions`: admin cadastra; duplicado |
| RF-9 Listagem | 8, 9, 15 | `user-service`: listagem sem senha · `guards`: admin sem password_hash · `admin-page`: HTML sem hash |
| RF-10 Desativação | 6, 8, 9, 15 | `auth-service`: inativo conta como falha · `access`/`guards`: inativo e versão divergente · `user-service`: desativação, login bloqueado, não a si mesmo, último admin, sem exclusão · `admin-actions`: sessão revogada; auto-desativação |
| RF-11 Troca obrigatória | 8, 13, 14 | `access`: must-change-password; permitido na troca · `guards`: redireciona para /trocar-senha em /painel e /admin/usuarios |
| RF-12 Regras da troca | 4, 10, 14 | `validation`: confirmação; nova = atual · `password-change-service`: 7 casos · `change-password-action`: signOut e sessão antiga recusada |
| RF-13 Primeiro admin | 11, 16 | `seed-admin`: cria; idempotente; variáveis ausentes · `startup`: seed só com ADMIN_* |
| RF-14 Publicação | 17 | `publishing`: ci.yml; publish.yml; sem workflow_dispatch; Dockerfile; standalone |
| RNF-1 Hash argon2id | 2, 5, 9, 11 | `security-config`: parâmetros · `password`: prefixo `$argon2id$v=19$m=19456,t=2,p=1$`; sem texto puro · `user-service`/`seed-admin`: hash argon2id · `login-action`: estado sem senha |
| RNF-2 Política de senha | 2, 4, 10, 11 | `validation`: 11/12/128/129; sem composição; igual ao e-mail · `password-change-service`: fora da política; igual ao e-mail · `seed-admin`: política |
| RNF-3 Sessão JWT | 7 | `session-policy`: claims mínimas; authConfig jwt/maxAge/httpOnly/lax |
| RNF-4 Autorização no servidor | 8, 12, 14, 15 | `guards`: desativado após login · `proxy-decision` (proxy sem banco) · `change-password-action`/`admin-actions`: sem sessão → /login |
| RNF-5 Validação Zod | 4, 7, 9, 14, 15 | `validation`: todos · `authorize`: entrada inválida · `user-service`: erros por campo · `admin-actions`: targetId não uuid |
| RNF-6 Cabeçalhos | 12 | `security-headers`: produção com HSTS; dev sem HSTS |
| RNF-7 Configuração | 2, 3, 16 | `env`: produção sem DATABASE_URL/AUTH_SECRET; dev com PGlite · `startup`: falha cedo; PGlite em dev |
| RNF-8 Qualidade | 1, 16, 17 | `yarn verify` (lint, typecheck, 118 testes, build) · `startup`: build não executa · `publishing`: CI roda verify |
| RNF-9 Health | 12 | `health`: 200 `{status:'ok'}` · `proxy-decision`: /api/health público |
| RNF-10 Idioma | 4, 6, 13, 14, 15 | mensagens pt-BR afirmadas literalmente em `validation`, `auth-service`, `login-action`, `user-service`; `layout` com `lang="pt-BR"` |

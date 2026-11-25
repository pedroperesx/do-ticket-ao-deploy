# Resumo da solução — TKT-1024: Sistema com controle de acesso via login e senha

- **Branch:** `TKT-1024/sistema-controle-acesso-login-senha` (criada a partir da `main`).
- **Entrada:** `action-plan.md` (18 tarefas, todas marcadas) e `description.md`.
- **Commits:** 1 de artefatos das etapas anteriores + 18 de tarefas + 1 deste resumo. Nada foi
  publicado: sem push, merge, tag ou disparo de workflow.

## Problema atacado

Não existia sistema: foi criada uma aplicação Next.js em que só pessoas autorizadas entram por
e-mail e senha, com perfis, administração de usuários, troca obrigatória de senha, bloqueio por
tentativas, expiração de sessão e publicação automática da imagem ao entrar na `main`.

## Mudanças implementadas

### Dados

- `src/server/db/schema.ts`: enum `user_role` (`admin|member`), tabela `users` (padrões
  `active = true`, `must_change_password = true`, `session_version = 1`) e `login_attempts`
  (chave = e-mail normalizado), ambas com `CHECK (email = lower(trim(email)))`.
- Migração versionada `drizzle/0000_organic_wolverine.sql` (Drizzle Kit), aplicável em banco vazio.
- `src/server/db/index.ts`: conexão única por processo. Com `DATABASE_URL` usa `postgres-js`; sem
  ela e fora de produção, PGlite em `PGLITE_DATA_DIR` (padrão `.data/pglite`).
- `src/server/db/migrate.ts`: `runMigrations(db, driver)` com o migrator do driver em uso.

### Autenticação

- `src/server/auth/password.ts`: argon2id (19456 KiB, t=2, p=1), verificação que nunca lança e hash
  fictício para e-mail inexistente (tempo equivalente).
- `src/server/auth/auth-service.ts`: `authenticate()` com relógio injetável. Bloqueio após 5 falhas
  por 15 min, que não se prolonga, vale para e-mails inexistentes, zera no sucesso e recomeça após
  expirar. Usuário inativo conta como falha com a mesma resposta neutra.
- `src/server/auth/session-policy.ts`: expiração por inatividade (30 min) e absoluta (8 h) em função
  pura; o callback `jwt` grava só `id`, `role`, `sessionVersion`, `mustChangePassword`, `loginAt`,
  `lastActivityAt`.
- `src/auth.config.ts` (sem banco, usado pelo proxy) e `src/auth.ts` (provedor de credenciais).
  Sessão JWT com `maxAge` de 30 min, `updateAge: 0`, cookie `httpOnly`, `SameSite=Lax`, `Secure`
  em produção.
- `src/server/auth/errors.ts`: `InvalidCredentialsError` (`invalid_credentials`) e `LockedOutError`
  (`locked`), subclasses de `CredentialsSignin`.

### Autorização

- `src/server/auth/access.ts`: decisão pura `evaluateAccess()`.
- `src/server/auth/guards.ts`: `requireUser()`/`requireAdmin()` releem o usuário no banco a cada
  requisição (projeção sem `password_hash`) e traduzem para `redirect('/login')`,
  `redirect('/trocar-senha')` ou `forbidden()` (HTTP 403, página `src/app/forbidden.tsx`).
- `src/proxy.ts` + `src/server/auth/proxy-decision.ts`: redirecionamento otimista, sem banco.
- `src/server/users/user-service.ts`: cadastro (e-mail duplicado recusado), listagem sem dados de
  senha, desativação lógica em transação (não a si mesmo, nem o último admin ativo) com
  `session_version + 1`.
- `src/server/users/password-change-service.ts`: troca com senha atual, política, confirmação,
  nova ≠ atual e ≠ e-mail; incrementa `session_version` (encerra todas as sessões).

### Interface

- Componentes no estilo shadcn/ui em `src/components/ui/` (`button`, `input`, `label`, `card`,
  `alert`) e `src/components/sign-out-button.tsx`.
- Rotas: `/` (redireciona), `/login`, `/painel`, `/trocar-senha`, `/admin/usuarios` (tabela,
  cadastro e desativação com `window.confirm`), `/api/auth/[...nextauth]`, `/api/health`.
- Server Actions finas (guarda → Zod → serviço → `revalidatePath`/`redirect`); nenhum estado
  devolvido contém senha. Textos em pt-BR, `<html lang="pt-BR">`.

### Publicação

- `Dockerfile` multi-stage `node:22-bookworm-slim`, saída `standalone`, copia `drizzle/`,
  `USER node`, `HEALTHCHECK` em `/api/health`; `.dockerignore`.
- `.github/workflows/ci.yml` (pull request → `yarn install --frozen-lockfile` + `yarn verify`) e
  `.github/workflows/publish.yml` (push na `main` → verificação → imagem no GHCR com tags
  `sha` longo e `latest`, usando só o `GITHUB_TOKEN`).
- `src/instrumentation.ts` + `src/server/startup.ts`: na inicialização valida o ambiente, aplica as
  migrações e, com as três `ADMIN_*`, roda o seed idempotente. Não roda durante o `next build`.
- `next.config.ts`: `output: 'standalone'`, `serverExternalPackages`, `authInterrupts`, cabeçalhos
  de segurança (`src/server/security-headers.ts`), `poweredByHeader: false`.

## Arquivos e fluxos impactados

Tudo é novo, exceto `.gitignore` (acrescentados `.env.*` e `!.env.example`) e os checkboxes do
`action-plan.md`. Principais fluxos:

1. **Login:** formulário → `loginAction` → `signIn('credentials')` → `authorizeCredentials` →
   `authenticate` → JWT → `/painel` (ou `/trocar-senha` se pendente, via `requireUser`).
2. **Requisição autenticada:** `proxy` decodifica o JWT (expira por inatividade/limite absoluto e
   renova o cookie) → página/ação chama `requireUser`/`requireAdmin` → banco.
3. **Administração:** `requireAdmin` → `createUser`/`deactivateUser` → `revalidatePath`.
4. **Troca de senha:** `requireUser({ allowPendingPasswordChange: true })` → `changePassword` →
   `signOut` para `/login?senha-alterada=1`.
5. **Implantação:** merge → `publish.yml` → imagem → contêiner valida ambiente, migra, faz seed
   opcional e sobe.

## Variáveis de ambiente e passos de implantação

| Variável | Obrigatória | Observação |
|---|---|---|
| `DATABASE_URL` | produção | PostgreSQL; sem ela a aplicação não sobe em produção |
| `AUTH_SECRET` | produção | `openssl rand -base64 32` |
| `PGLITE_DATA_DIR` | não | só desenvolvimento (padrão `.data/pglite`) |
| `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD` | não | primeiro admin; seed só com as três |
| `AUTH_URL` | não | URL pública atrás de proxy reverso |

Passos:

1. Configurar `DATABASE_URL` e `AUTH_SECRET` na plataforma de execução.
2. Primeira implantação: definir também as três `ADMIN_*` (a senha provisória precisa ter 12 a 128
   caracteres). A inicialização cria o admin com troca obrigatória; depois do primeiro acesso, as
   variáveis podem ser removidas (o seed é idempotente e não altera um e-mail existente).
3. Migrações: aplicadas automaticamente na inicialização do contêiner. Rodar **uma réplica por vez**
   durante a atualização.
4. Alternativa ao seed na inicialização, a partir de um checkout com acesso ao banco:
   `ADMIN_EMAIL=… ADMIN_NAME=… ADMIN_PASSWORD=… DATABASE_URL=… yarn db:seed-admin`.

## Validações executadas

- **`yarn verify`** (`env -u DATABASE_URL -u AUTH_SECRET`, após a tarefa 18):
  - lint (`eslint .`): sem erros nem avisos;
  - typecheck (`next typegen && tsc --noEmit`): sem erros;
  - testes: `Test Files  25 passed (25)` e `Tests  118 passed (118)`, 0 pulados — exatamente a
    contagem prevista no plano;
  - build: `✓ Compiled successfully`, rotas `/`, `/admin/usuarios`, `/api/auth/[...nextauth]`,
    `/api/health`, `/login`, `/painel`, `/trocar-senha` e `ƒ Proxy (Middleware)`.
- `yarn install --frozen-lockfile`: lockfile consistente.
- `git grep '$argon2id$'` fora de `password.ts` e `tests/`: só menções ao prefixo nos documentos
  das etapas 1 e 2; nenhum hash real.
- `git status`: sem `.env`, `.data/` ou `.next/`.
- `yarn db:seed-admin` com `PGLITE_DATA_DIR=.data/seed-check`, duas vezes: 1ª "Administrador
  criado: admin@exemplo.com", 2ª "Já existe usuário com este e-mail; nada foi alterado."; sem
  variáveis: "Defina ADMIN_EMAIL, ADMIN_NAME e ADMIN_PASSWORD." e código 1. Diretório apagado.
- `next start` sem `DATABASE_URL`/`AUTH_SECRET`: falha na instrumentação com "Configuração
  inválida: defina DATABASE_URL e AUTH_SECRET para iniciar em produção." (RNF-7).
- Smoke em `yarn dev` (PGlite temporário, apagado depois), via `curl`:
  - `/api/health` → `200 {"status":"ok"}` com `X-Frame-Options: DENY`;
  - `/painel` sem sessão → `307 /login`;
  - inicialização registrou "Migrações aplicadas (pglite)." e "Administrador criado.";
  - senha errada → `?error=CredentialsSignin&code=invalid_credentials`;
  - senha correta → `/painel`, que redirecionou para `/trocar-senha` (troca pendente), e
    `/trocar-senha` → 200;
  - `/api/auth/session` expôs só `id`, `role`, `sessionVersion`, `mustChangePassword`.
  A troca de senha e a administração pela interface não foram exercitadas no navegador (Server
  Actions); estão cobertas pelos testes de ação.

## Desvios do plano

1. **`vite@8.3.8` adicionado como dependência de desenvolvimento.** No Vitest 5.1.1, `vite` é
   `peerDependency` e não é instalado junto; sem ele o Vitest não inicia.
2. **`vite-tsconfig-paths` removido e configuração em `vitest.config.mts`.** O Vite 8 resolve os
   `paths` do tsconfig nativamente (`resolve.tsconfigPaths: true`) e avisava que o plugin é
   redundante; a extensão `.mts` elimina o aviso de ESM carregado como CommonJS. `tsconfig.json`
   inclui `*.config.mts`.
3. **`zod` e `@node-rs/argon2` instalados na tarefa 2**, e não nas 4 e 5, porque `env.ts` e
   `security-config.ts` (tarefa 2) já dependem deles. Versões as do plano.
4. **`Algorithm.Argon2id` como literal tipado.** `Algorithm` é `const enum` ambiente, inacessível
   com `isolatedModules`; `ARGON2_OPTIONS.algorithm` usa `2 as Algorithm.Argon2id` (comentado).
5. **`test.server.deps.inline: ['next-auth']` no Vitest.** O `next-auth` importa `next/server` sem
   extensão em ESM, o que o Node não resolve fora do Vite.
6. **`maxWorkers: '50%'` no Vitest.** Com um worker por núcleo, 13 arquivos subindo PGlite e
   calculando argon2 em paralelo estouraram o tempo dos hooks (20 s) numa execução; com metade dos
   núcleos o tempo de testes caiu de ~22 s para ~18 s e ficou estável.
7. **`authorizeCredentials` em `src/server/auth/authorize.ts`**, e não dentro de `src/auth.ts`, para
   ser testada sem inicializar o `NextAuth()`.
8. **Sessão expõe também `sessionVersion`.** O plano listava só `id`, `role` e
   `mustChangePassword` no `sessionCallback`, mas as guardas precisam comparar a versão do token
   com a do banco. Não é dado sensível.
9. **`src/server/db/types.ts`** (tipos `Db`, `DbDriver`, `Schema`) separado de `index.ts`, para que
   serviços, testes e o script de seed não importem o módulo `server-only`; `index.ts` expõe
   `getDatabase()` (`{ db, driver }`) além de `getDb()`.
10. **Cabeçalhos em `src/server/security-headers.ts`**, importado pelo `next.config.ts`, em vez de
    exportar `securityHeaders` do próprio `next.config.ts`; acrescentado `poweredByHeader: false`.
11. **`db:seed-admin` = `tsx --conditions=react-server scripts/seed-admin.ts`.** O pacote
    `server-only` lança erro fora da condição `react-server`; a flag permite reutilizar `getDb()`.
12. **Assinaturas de serviço aceitam entrada crua** (`CreateUserRawInput`,
    `ChangePasswordRawInput`, valores `unknown` vindos de `FormData`) e um `hasher` opcional, para
    que o Zod do serviço seja a única validação e o teste de "e-mail inexistente executa
    verificação de hash" use um hasher espionado em vez de mock de módulo.
13. **`runStartup` recebe `connect(env)`** em vez de `getDb`, para o teste verificar que o ambiente
    sem `DATABASE_URL` chega ao conector (PGlite) e aplicar as migrações reais.
14. **`CurrentUser` inclui `active`**, além dos campos listados.
15. **`loginAction` relança todo erro que não é do Auth.js** (inclui o redirect de sucesso) em vez de
    chamar `unstable_rethrow`; o efeito é o mesmo e o teste cobre o caso.
16. **Teste do `.env.example` também varre `env.X` e `source.X`**, porque `env.ts` lê as variáveis de
    um objeto injetado e não de `process.env.X` diretamente.
17. **`.gitignore` ganhou `.env.*` e `!.env.example`.**
18. **Constante `EMAIL_MAX_LENGTH = 254`** em `security-config.ts`, para não deixar número mágico no
    schema de e-mail.
19. Conferências pedidas pelo plano: `experimental.authInterrupts` **continua necessário** no Next
    16.4.6 (documentação em `node_modules/next/dist/docs` marca `forbidden()` como experimental);
    o `proxy.ts` usa export `default` (aceito pela convenção); `typecheck` com `next typegen`
    funcionou como previsto.

## Limitações conhecidas

- **Imagem Docker não construída localmente** (máquina sem Docker); será validada no primeiro run do
  `publish.yml` após o merge.
- **Driver `postgres-js` não exercitado contra PostgreSQL real** (máquina sem PostgreSQL); só o
  caminho PGlite é testado. O migrator e o driver são os oficiais do Drizzle 0.45.4.
- **Renovação da inatividade depende do `proxy`.** O cookie (e `lastActivityAt`) é reemitido nas
  requisições que passam pelo `proxy`, cujo matcher cobre todas as rotas exceto estáticos; o
  `auth()` em componentes de servidor não consegue regravar cookie.
- **Contagem de tentativas não é transacional com a leitura do bloqueio.** Tentativas simultâneas
  podem passar um pouco de 5 antes de o bloqueio ser gravado; o bloqueio é aplicado logo depois.
  Não há limitação por IP (fora de escopo), então alguém que conheça um e-mail consegue mantê-lo
  bloqueado repetindo tentativas a cada 15 min.
- **Log do Auth.js:** cada login recusado gera `[auth][error] CredentialsSignin` no log do servidor
  (sem e-mail nem senha).
- **Endpoint REST do Auth.js** (`POST /api/auth/callback/credentials`) também aceita login; usa o
  mesmo `authorize`, com as mesmas regras de bloqueio e mensagem neutra.
- **`next dev` executado por agente** acrescenta um bloco `nextjs-agent-rules` ao `AGENTS.md`. Isso
  aconteceu no smoke test e foi revertido (o `AGENTS.md` não faz parte desta entrega); pessoas
  rodando `next dev` fora de um agente não disparam esse comportamento.
- Funcionalidades fora de escopo continuam ausentes (recuperação/redefinição de senha, reativação,
  edição e exclusão de usuários, troca de perfil, 2FA/SSO, auditoria persistida, E2E em navegador).

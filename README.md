# Controle de acesso (TKT-1024)

Sistema interno com login por e-mail e senha, perfis `admin` e `member`, cadastro e desativação de
usuários pela administração, troca de senha obrigatória no primeiro acesso, bloqueio temporário
após tentativas erradas e sessão com expiração. Cada merge na `main` publica uma imagem de
contêiner no GitHub Container Registry.

Este repositório também contém o pipeline de agentes que produziu o código (`.claude/`, `docs/`,
`scripts/stage.sh`); veja `AGENTS.md`.

## Stack

Next.js 16 (App Router) + React 19 + TypeScript estrito · Auth.js v5 (`next-auth@5.0.0-beta.32`)
com provedor de credenciais e sessão JWT · Drizzle ORM com PostgreSQL (`postgres`) em produção e
PGlite em desenvolvimento e testes · `@node-rs/argon2` · Tailwind CSS v4 com componentes no estilo
shadcn/ui · Zod 4 · Vitest · Yarn 1 · Node 22.

## Arquitetura

```
src/
  app/                     rotas (App Router) e Server Actions finas
  components/              botão "Sair" e componentes de interface (ui/)
  lib/validation.ts        schemas Zod e política de senha
  server/
    security-config.ts     todos os limites de segurança (constantes nomeadas)
    env.ts                 leitura e validação das variáveis de ambiente
    clock.ts               relógio injetável
    db/                    esquema, conexão (PostgreSQL ou PGlite) e migrações
    auth/                  hash, autenticação com bloqueio, política de sessão, guardas, proxy
    users/                 cadastro, listagem, desativação, troca de senha, seed do admin
    startup.ts             inicialização: ambiente, migrações e seed opcional
  auth.config.ts           Auth.js sem banco (usado pelo proxy)
  auth.ts                  Auth.js completo com o provedor de credenciais
  proxy.ts                 redirecionamento otimista (antigo middleware)
  instrumentation.ts       chama a inicialização antes de atender requisições
drizzle/                   migrações SQL versionadas
```

- **Camadas.** As Server Actions só fazem guarda → validação Zod → serviço →
  `revalidatePath`/`redirect`. Os serviços recebem `db`, relógio e hasher por parâmetro e são
  testados com PGlite em memória e relógio fixo.
- **Auth.js dividido.** `auth.config.ts` não importa banco nem argon2 e é o único usado pelo
  `proxy.ts`; `auth.ts` acrescenta o provedor de credenciais, cujo `authorize` delega a
  `authenticate()`.
- **Sessão.** JWT em cookie `httpOnly`, `SameSite=Lax`, `Secure` em produção. O token guarda só
  `id`, `role`, `sessionVersion`, `mustChangePassword`, `loginAt` e `lastActivityAt`. O callback
  `jwt` invalida o token após 30 minutos sem atividade ou 8 horas após o login; o cookie é
  reemitido a cada requisição que passa pelo proxy (`updateAge: 0`).
- **Guardas.** Toda página protegida e toda Server Action chama `requireUser()` ou
  `requireAdmin()` como primeira instrução. Elas releem o usuário no banco a cada requisição e
  recusam se ele não existe, está inativo ou se `session_version` diverge do token. Troca de senha
  pendente leva a `/trocar-senha`; `member` em rota de administração recebe "Acesso negado"
  (HTTP 403, via `forbidden()`).
- **`session_version`.** Desativar o usuário ou trocar a senha incrementa a versão, o que derruba
  todas as sessões abertas na requisição seguinte.
- **Proxy otimista.** `src/proxy.ts` não consulta o banco: sem sessão em rota protegida vai para
  `/login`; com sessão em `/login` vai para `/painel`.

## Rotas

| Rota | Acesso |
|---|---|
| `/` | redireciona para `/painel` ou `/login` |
| `/login` | pública |
| `/painel` | qualquer usuário autenticado e ativo |
| `/trocar-senha` | autenticado (inclusive com troca pendente) |
| `/admin/usuarios` | só `admin` (lista, cadastro, desativação) |
| `/api/auth/*` | Auth.js |
| `/api/health` | pública; `200 {"status":"ok"}` |

## Comandos

Todos com o Node do `nvm` (`source ~/.nvm/nvm.sh`):

| Comando | O que faz |
|---|---|
| `yarn install --frozen-lockfile` | instala as dependências fixadas |
| `yarn dev` | servidor de desenvolvimento (PGlite em `.data/pglite`, migrações na inicialização) |
| `yarn verify` | `lint` + `typecheck` + `test` + `build` (o mesmo que o CI roda) |
| `yarn test` | Vitest com PGlite em memória |
| `yarn db:generate` | gera migração em `drizzle/` a partir de `src/server/db/schema.ts` |
| `yarn db:seed-admin` | cria o primeiro admin a partir de `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD` |

Primeiro acesso em desenvolvimento:

```bash
cp .env.example .env.local   # preencha AUTH_SECRET e ADMIN_PASSWORD (12 a 128 caracteres)
yarn db:seed-admin           # ou deixe a inicialização do servidor criar o admin
yarn dev                     # http://localhost:3000
```

## Variáveis de ambiente

Documentadas em `.env.example`.

| Variável | Uso |
|---|---|
| `DATABASE_URL` | PostgreSQL. Obrigatória em produção; vazia em desenvolvimento usa PGlite. |
| `AUTH_SECRET` | segredo do cookie de sessão. Obrigatório em produção. |
| `PGLITE_DATA_DIR` | diretório do PGlite em desenvolvimento (padrão `.data/pglite`). |
| `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD` | primeiro administrador (seed idempotente). |
| `AUTH_URL` | opcional; URL pública atrás de proxy reverso. |

Em produção, sem `DATABASE_URL` ou `AUTH_SECRET` a aplicação não sobe (erro que cita só o nome da
variável).

## Regras de segurança

Valores em `src/server/security-config.ts`:

| Regra | Valor |
|---|---|
| Hash de senha | argon2id, 19456 KiB de memória, 2 iterações, paralelismo 1 |
| Política de senha | 12 a 128 caracteres, sem regras de composição, diferente do e-mail |
| Bloqueio | 5 falhas consecutivas por e-mail → 15 minutos, inclusive com a senha correta |
| Inatividade | sessão expira após 30 minutos sem uso |
| Limite absoluto | sessão expira 8 horas após o login |

- Mensagem única "E-mail ou senha inválidos." para senha errada, e-mail inexistente e usuário
  desativado; a verificação de hash roda contra um hash fictício quando o e-mail não existe.
- O bloqueio vale também para e-mails inexistentes e não se prolonga com novas tentativas.
- Nenhuma senha ou hash sai do banco para a interface: as consultas usam projeções sem
  `password_hash`.
- Cabeçalhos: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin` e, em produção, `Strict-Transport-Security`.
- O admin não desativa a si mesmo nem o último admin ativo. Não há exclusão física.

## Implantação

- **CI** (`.github/workflows/ci.yml`): em pull request para a `main`, roda
  `yarn install --frozen-lockfile` e `yarn verify`.
- **Publicação** (`.github/workflows/publish.yml`): em push na `main`, roda a mesma verificação e,
  se verde, constrói o `Dockerfile` e publica `ghcr.io/<owner>/<repo>:<sha>` e `:latest` com o
  `GITHUB_TOKEN`.
- **Imagem:** multi-stage `node:22-bookworm-slim`, saída `standalone`, usuário `node`, porta 3000,
  `HEALTHCHECK` em `/api/health`.
- **Na inicialização** o contêiner valida o ambiente, aplica as migrações pendentes de `drizzle/`
  e, se as três `ADMIN_*` estiverem definidas, cria o primeiro admin (idempotente). Rode **uma
  réplica por vez** durante a atualização, para que só uma instância aplique migrações; com várias
  réplicas, transforme a migração em passo separado.
- `DATABASE_URL` e `AUTH_SECRET` são configurados na plataforma de execução, nunca no repositório.

## Limitações (fora de escopo)

Recuperação de senha por e-mail e redefinição pelo admin; reativação, edição e exclusão de
usuários; troca de perfil; 2FA e SSO; trilha de auditoria persistida; limitação por IP; testes
ponta a ponta em navegador; conteúdo de negócio no painel; provisionamento da infraestrutura que
executa a imagem.

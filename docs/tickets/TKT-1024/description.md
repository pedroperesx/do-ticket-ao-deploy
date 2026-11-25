# [MELHORIA] TKT-1024 — Sistema com controle de acesso via login e senha

## Descrição

A Coordenação de Operações precisa de um sistema interno em que só pessoas autorizadas entram,
usando e-mail e senha. Administradores cadastram novos usuários e desativam quem sai da equipe;
usuários comuns veem apenas o painel inicial e não chegam à área de administração. As senhas são
guardadas de forma ilegível, o acesso é bloqueado por alguns minutos depois de várias tentativas
erradas, a sessão termina sozinha após um período sem uso (e no fim da jornada) e quem recebe uma
senha criada pelo administrador é obrigado a trocá-la no primeiro acesso. Depois que o código é
aprovado, a versão nova é publicada automaticamente, sem passos manuais.

## Contexto

### Atual

Não existe sistema. O repositório contém apenas o pipeline de agentes (`.claude/`, `scripts/`,
`docs/`), sem código de aplicação, sem banco e sem workflow de publicação. A máquina de
desenvolvimento não tem Docker nem PostgreSQL; tem Node 22 (`.nvmrc`) e Yarn 1.

### Esperado

Uma aplicação web Next.js na raiz do repositório com:

- tela de login por e-mail e senha;
- painel inicial acessível a qualquer usuário autenticado e ativo;
- área de administração de usuários (listar, cadastrar, desativar), acessível só ao perfil `admin`;
- troca de senha obrigatória no primeiro acesso;
- bloqueio temporário após tentativas erradas e expiração automática de sessão;
- CI em pull request e publicação automática de uma imagem de contêiner ao entrar na `main`.

## Requisitos

### Funcionais

- **RF-1 Login.** Usuário ativo entra com e-mail e senha corretos e é levado ao painel (ou à troca
  de senha, se pendente). O e-mail é comparado sem diferenciar maiúsculas e sem espaços nas pontas.
- **RF-2 Mensagem de erro neutra.** E-mail inexistente, senha errada e usuário desativado recebem a
  mesma mensagem ("E-mail ou senha inválidos."), com mesmo código HTTP e tempo de resposta
  equivalente (a verificação de hash roda mesmo quando o e-mail não existe).
- **RF-3 Bloqueio por tentativas.** Após 5 tentativas erradas consecutivas para o mesmo e-mail, o
  login desse e-mail fica bloqueado por 15 minutos, inclusive com a senha correta. A mensagem
  durante o bloqueio é "Muitas tentativas. Tente novamente em alguns minutos." e é a mesma para
  e-mails existentes e inexistentes. Tentativas durante o bloqueio não prolongam o bloqueio. Login
  bem-sucedido zera o contador; o contador também zera quando o bloqueio expira.
- **RF-4 Expiração de sessão.** A sessão expira após 30 minutos sem atividade e, em qualquer caso,
  8 horas após o login. Sessão expirada leva à tela de login.
- **RF-5 Logout.** Todo usuário autenticado tem um botão "Sair" que encerra a sessão.
- **RF-6 Perfis.** Existem dois perfis: `admin` e `member`. Ambos acessam o painel inicial; só
  `admin` acessa a área de administração.
- **RF-7 Bloqueio da área de administração.** Usuário `member` que acessa qualquer rota de
  administração recebe a página "Acesso negado" (HTTP 403), e qualquer ação administrativa
  (criar, desativar) chamada por ele é recusada no servidor, independentemente da interface.
- **RF-8 Cadastro de usuário.** O admin cadastra usuário informando nome, e-mail, perfil e senha
  provisória. E-mail duplicado é recusado com mensagem clara. O usuário nasce ativo e com troca de
  senha obrigatória.
- **RF-9 Listagem de usuários.** O admin vê a lista de usuários com nome, e-mail, perfil, situação
  (ativo/desativado) e data de cadastro. A senha (nem o hash) nunca aparece.
- **RF-10 Desativação.** O admin desativa um usuário. O desativado não consegue mais entrar
  (mensagem neutra do RF-2) e qualquer sessão aberta dele deixa de valer na próxima requisição. O
  admin não pode desativar a si mesmo, e o sistema impede desativar o último admin ativo. Não há
  exclusão física.
- **RF-11 Troca obrigatória no primeiro acesso.** Usuário com troca pendente, ao entrar, só
  consegue acessar a tela de troca de senha e o "Sair"; qualquer outra rota redireciona para a
  troca.
- **RF-12 Regras da troca de senha.** A troca exige senha atual, nova senha e confirmação. A nova
  senha precisa cumprir a política do RNF-2, ser diferente da atual e igual à confirmação. Após a
  troca, todas as sessões do usuário são encerradas e ele entra de novo com a nova senha.
- **RF-13 Primeiro administrador.** Um comando idempotente cria o primeiro admin a partir de
  variáveis de ambiente (`ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD`), com troca de senha
  obrigatória. Se o e-mail já existir, o comando não altera nada.
- **RF-14 Publicação automatizada.** Pull request roda a verificação completa. Merge na `main` roda
  a verificação e publica uma imagem de contêiner versionada pelo commit, sem passo manual.

### Não funcionais

- **RNF-1 Armazenamento de senha.** Senhas são guardadas apenas como hash argon2id
  (`@node-rs/argon2`) com memória de 19 MiB (19456 KiB), 2 iterações e paralelismo 1 (mínimo
  recomendado pela OWASP). Nenhuma senha em texto puro em banco, log ou resposta.
- **RNF-2 Política de senha.** Mínimo de 12 e máximo de 128 caracteres; sem regras de composição
  obrigatória (alinhado ao NIST SP 800-63B); não pode ser igual ao e-mail. Vale para senha
  provisória, troca e admin inicial.
- **RNF-3 Sessão.** Sessão JWT do Auth.js v5 em cookie `httpOnly`, `SameSite=Lax`, `Secure` em
  produção, assinada com `AUTH_SECRET`. O token carrega id, perfil, versão de sessão, troca
  pendente e instante do login; nunca carrega dados sensíveis.
- **RNF-4 Autorização no servidor.** Toda página protegida e toda Server Action revalida no banco,
  a cada requisição, que o usuário existe, está ativo, que a versão de sessão confere e que o
  perfil permite a operação. O `proxy` (antigo middleware) só faz o redirecionamento otimista.
- **RNF-5 Validação de entrada.** Todo formulário é validado com Zod no servidor (e-mail válido,
  nome de 1 a 100 caracteres, perfil em `admin|member`, senha conforme RNF-2).
- **RNF-6 Cabeçalhos de segurança.** Respostas incluem `X-Frame-Options: DENY`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` e
  `Strict-Transport-Security` em produção.
- **RNF-7 Configuração.** Em produção a aplicação não sobe sem `DATABASE_URL` e `AUTH_SECRET`
  (falha explícita na inicialização, sem cair para banco embutido). Em desenvolvimento e testes,
  sem `DATABASE_URL`, usa PGlite.
- **RNF-8 Qualidade.** `yarn verify` executa lint, typecheck, testes (Vitest com PGlite em memória)
  e build, e termina verde. TypeScript em modo estrito.
- **RNF-9 Disponibilidade.** `GET /api/health` responde 200 com `{"status":"ok"}`, sem exigir
  login e sem expor detalhes internos, para a verificação de vida da plataforma.
- **RNF-10 Idioma.** Interface em português do Brasil; identificadores de código em inglês.

## Solução

**Stack.** Stack padrão da organização, sem desvios: Next.js 16 (App Router) + React 19 +
TypeScript estrito; Auth.js v5 (`next-auth@5`) com provedor de credenciais e sessão JWT; Drizzle
ORM com PostgreSQL em produção e PGlite em desenvolvimento e testes; `@node-rs/argon2`; Tailwind
CSS v4 com componentes no estilo shadcn/ui; Zod; Vitest; Yarn 1; Node 22. A aplicação fica na raiz
do repositório, convivendo com `.claude/`, `scripts/` e `docs/`.

**Modelo de dados.** Duas tabelas, criadas por migração do Drizzle Kit versionada no repositório.

- `users`: `id` (uuid, PK), `name` (texto), `email` (texto, único, sempre normalizado em
  minúsculas), `password_hash` (texto), `role` (enum `admin|member`), `active` (booleano, padrão
  verdadeiro), `must_change_password` (booleano), `session_version` (inteiro, padrão 1),
  `created_at`, `updated_at`, `deactivated_at` (nulo enquanto ativo).
- `login_attempts`: `email` (texto normalizado, PK), `failed_count` (inteiro), `locked_until`
  (timestamp, nulo), `last_failed_at` (timestamp). Registra tentativas também de e-mails
  inexistentes, para que o bloqueio se comporte igual com ou sem conta (RF-3 sem enumeração).

**Fluxo de login.** O `authorize` do provedor de credenciais delega a um serviço de autenticação
puro e testável, que recebe e-mail, senha e o relógio (injetável). Ordem das regras: normaliza o
e-mail; se `login_attempts.locked_until` está no futuro, recusa com o código de bloqueio sem
verificar senha nem incrementar; busca o usuário; verifica a senha contra o hash dele ou contra um
hash fictício fixo quando não existe (tempo equivalente); falha ou usuário inativo incrementa o
contador e, ao chegar em 5, grava `locked_until = agora + 15 min` e recusa com mensagem neutra;
sucesso zera o registro de tentativas e devolve id, perfil, `session_version`,
`must_change_password` e o instante do login. O erro de bloqueio usa um `CredentialsSignin` com
código próprio para a tela exibir a mensagem do RF-3.

**Sessão e expiração.** `session.maxAge` de 30 minutos com renovação a cada requisição autenticada
(inatividade). O callback `jwt` grava `loginAt` no login e invalida o token quando
`agora - loginAt > 8 h` (limite absoluto). Os limites (5 tentativas, 15 min, 30 min, 8 h) ficam em
um único módulo de configuração de segurança, como constantes nomeadas.

**Autorização.** Uma camada de acesso a dados no servidor expõe `requireUser()` e `requireAdmin()`.
Ambas leem a sessão, buscam o usuário no banco e recusam se ele não existe, está inativo ou se
`session_version` diverge do token; `requireUser()` redireciona para a troca de senha se houver
troca pendente (exceto na própria tela de troca); `requireAdmin()` responde "Acesso negado" (403)
para `member`. Toda página protegida e toda Server Action chama uma delas como primeira instrução.
O `proxy.ts` faz apenas o redirecionamento otimista (sem sessão vai para `/login`; com sessão em
`/login` vai para `/painel`). Desativar usuário ou trocar a senha incrementa `session_version`, o
que derruba sessões abertas na requisição seguinte.

**Telas e rotas.** `/` redireciona conforme a sessão; `/login`; `/painel` (boas-vindas com nome e
perfil, e link para a administração quando admin); `/trocar-senha`; `/admin/usuarios` (lista,
formulário de cadastro e ação de desativar com confirmação); `/api/auth/*` (Auth.js);
`/api/health`. Mutações via Server Actions validadas com Zod, que devolvem erros por campo para o
formulário.

**Primeiro admin.** Script `yarn db:seed-admin` lê `ADMIN_EMAIL`, `ADMIN_NAME` e `ADMIN_PASSWORD`,
valida com as mesmas regras do RNF-2, e cria o admin com troca obrigatória se o e-mail ainda não
existir. Sem as variáveis, termina com erro explicativo.

**Banco por ambiente.** Um único módulo de conexão escolhe o driver: com `DATABASE_URL`, usa
PostgreSQL (`postgres-js` ou `node-postgres`); sem ela e fora de produção, usa PGlite persistido em
`.data/` (já no `.gitignore`); nos testes, PGlite em memória com as migrações aplicadas a cada
suíte. Em produção, ausência de `DATABASE_URL` aborta a inicialização.

**Publicação.** Dois workflows do GitHub Actions: `ci.yml` em `pull_request` roda `yarn install
--frozen-lockfile` e `yarn verify`; `publish.yml` em `push` na `main` roda a mesma verificação e,
se verde, constrói a imagem a partir de um `Dockerfile` multi-stage (base `node:22-bookworm-slim`,
saída `standalone` do Next, usuário não root) e a publica no GitHub Container Registry com as tags
do SHA do commit e `latest`, usando o `GITHUB_TOKEN`. O contêiner aplica as migrações pendentes do
Drizzle na inicialização, antes de subir o servidor. Segredos (`DATABASE_URL`, `AUTH_SECRET`) são
configurados na plataforma de execução, nunca no repositório. Um `.env.example` documenta todas as
variáveis. O merge na `main` é do dev; nenhum agente dispara o workflow.

**Fora de escopo.** Recuperação de senha por e-mail e redefinição de senha pelo admin;
reativação, edição e exclusão de usuários; troca de perfil de usuário existente; autenticação de
dois fatores e SSO; trilha de auditoria persistida; limitação por IP; testes ponta a ponta em
navegador; conteúdo de negócio no painel; provisionamento da infraestrutura que executa a imagem
(servidor, banco gerenciado, DNS, TLS).

## Decisões

| Decisão | Alternativa descartada | Motivo |
|---|---|---|
| Stack padrão (Next.js 16, Auth.js v5, Drizzle, PGlite/PostgreSQL) | Outra stack ou framework de autenticação | Regra do `AGENTS.md`; nada no ticket justifica desvio. |
| Sessão JWT com `session_version` checada no banco a cada requisição | Sessão em banco (adapter do Auth.js) | Provedor de credenciais do Auth.js só suporta JWT; a versão de sessão dá a revogação que a desativação exige. |
| Bloqueio por e-mail em tabela própria, contando e-mails inexistentes | Contador na tabela `users` | Contador em `users` só existiria para contas reais e o bloqueio revelaria quais e-mails existem. |
| Bloqueio temporário de 15 min que não se prolonga | Bloqueio permanente até ação do admin, ou prolongado a cada tentativa | Ticket pede "por um tempo"; bloqueio permanente ou prolongável vira negação de serviço contra o usuário legítimo. |
| Hash fictício quando o e-mail não existe | Retornar imediatamente | Evita enumeração de e-mails por diferença de tempo. |
| Autorização no servidor (camada de dados + Server Actions) e `proxy` só otimista | Autorização só no `proxy`/middleware | Recomendação do Next.js; o `proxy` não protege Server Actions e não deve consultar banco a cada requisição. |
| Troca de senha encerra todas as sessões e pede novo login | Atualizar o token em vigor | Mais simples e mais seguro: qualquer sessão emitida com a senha antiga deixa de valer. |
| Senha provisória definida pelo admin | Senha gerada pelo sistema ou convite por e-mail | O ticket diz "senha cadastrada por um administrador"; envio de e-mail não existe no escopo. |
| Desativação lógica (`active = false`) | Exclusão física | Preserva histórico e permite reativar em ticket futuro. |
| Imagem de contêiner no GHCR com migração na inicialização | Deploy direto em PaaS específico (Vercel etc.) | Destino de execução não foi informado; a imagem roda em qualquer plataforma e usa só o `GITHUB_TOKEN`. |
| Base `node:22-bookworm-slim` | `node:22-alpine` | `@node-rs/argon2` tem binário pronto para glibc; evita problemas com musl. |
| Política de senha só por tamanho (12 a 128) | Exigir maiúscula, número e símbolo | NIST SP 800-63B; o máximo limita custo de hash com entradas enormes. |

## Premissas

- Bloqueio após 5 tentativas erradas consecutivas por 15 minutos; o ticket diz apenas "várias" e
  "por um tempo". Valores alinhados à prática de mercado (OWASP).
- Sessão expira após 30 minutos de inatividade e no máximo 8 horas após o login (jornada de
  trabalho); o ticket não define prazo.
- Senha mínima de 12 caracteres e máxima de 128; o ticket não define política.
- Parâmetros do argon2id no mínimo recomendado pela OWASP (19 MiB, 2 iterações, paralelismo 1),
  para equilibrar segurança e tempo de resposta em servidor modesto.
- "Painel inicial" é uma página de boas-vindas com nome e perfil do usuário; o ticket não descreve
  conteúdo de negócio.
- Usuário desativado recebe a mesma mensagem de credenciais inválidas, para não revelar a situação
  da conta a quem tenta adivinhar.
- O admin não pode desativar a si mesmo nem o último admin ativo, para o sistema nunca ficar sem
  administração.
- Redefinição de senha pelo admin, recuperação por e-mail e reativação ficam fora de escopo, porque
  o ticket só pede cadastrar e desativar. Sem elas, quem esquecer a senha depende de um novo
  cadastro com outro e-mail; recomenda-se ticket próprio.
- Publicação automatizada significa publicar, a cada merge na `main`, uma imagem de contêiner no
  GitHub Container Registry; o ticket não informa a plataforma de execução, que fica fora de
  escopo. O repositório será hospedado no GitHub.
- As migrações rodam na inicialização do contêiner, assumindo uma instância por vez; com várias
  réplicas, a migração deve virar um passo separado (registrar na GMUD).
- O primeiro admin é criado por comando com variáveis de ambiente, porque sem ele ninguém consegue
  cadastrar usuários.
- O `Dockerfile` não pode ser testado nesta máquina (sem Docker); a validação local é `yarn build`
  com saída `standalone`, e a construção da imagem é validada no CI.

## Prompt para o Plano de Ação

```
Scope= TKT-1024: build, at the repository root (alongside .claude/, scripts/, docs/), a new internal
web app with email+password login, roles admin/member, admin user management (list, create,
deactivate), forced password change on first access, temporary lockout after failed attempts,
session expiry, plus GitHub Actions CI and automated container publishing on merge to main.

Goal= Only authorized, active users get in. Members see only /painel; admins also see
/admin/usuarios. Passwords are argon2id hashes. Login errors never reveal whether an email exists.
Sessions expire and can be revoked. A merged main produces a published image with no manual step.

Stack= Next.js 16 App Router, React 19, strict TypeScript, Auth.js v5 (next-auth@5) Credentials
provider with JWT sessions, Drizzle ORM + drizzle-kit migrations, PostgreSQL in production via
DATABASE_URL, PGlite in dev (persisted in .data/) and tests (in-memory), @node-rs/argon2, Tailwind
CSS v4 + shadcn/ui-style components, Zod, Vitest, Yarn 1, Node 22. No Docker or PostgreSQL on the dev
machine.

Constraints=
- Data: table users(id uuid pk, name, email unique lowercase, password_hash, role enum admin|member,
  active bool default true, must_change_password bool, session_version int default 1, created_at,
  updated_at, deactivated_at null). Table login_attempts(email pk normalized, failed_count,
  locked_until null, last_failed_at). Track attempts for non-existent emails too.
- Security constants in one module: MAX_FAILED_ATTEMPTS=5, LOCKOUT=15min, SESSION_IDLE=30min
  (session.maxAge with sliding renewal), SESSION_ABSOLUTE=8h (loginAt claim checked in jwt
  callback), password length 12..128, password != email, no composition rules.
- argon2id params: memoryCost 19456 KiB, timeCost 2, parallelism 1. When the email does not exist,
  verify against a fixed dummy hash to equalize timing.
- Login logic lives in a pure, testable auth service with an injectable clock; authorize() delegates
  to it. Order: normalize email; if locked_until > now reject with lockout code (no password check,
  no increment, lock not extended); verify password; wrong password, unknown email or inactive user
  -> increment, lock at 5, same generic message "E-mail ou senha inválidos."; success -> reset
  attempts. Lockout message "Muitas tentativas. Tente novamente em alguns minutos." identical for
  existing and non-existing emails (custom CredentialsSignin code).
- JWT carries only id, role, sessionVersion, mustChangePassword, loginAt. Cookie httpOnly,
  SameSite=Lax, Secure in production, signed with AUTH_SECRET.
- Server-side authorization: requireUser() and requireAdmin() load the user from the DB on every
  request and reject if missing, inactive or session_version mismatch; requireUser() redirects to
  /trocar-senha while must_change_password is true; requireAdmin() renders "Acesso negado" with
  HTTP 403 for members. Every protected page and every Server Action calls one of them first.
  proxy.ts only does optimistic redirects.
- Routes: / (redirect), /login, /painel, /trocar-senha, /admin/usuarios, /api/auth/*, /api/health
  (200 {"status":"ok"}, public).
- Admin: create user (name 1..100, email, role, temporary password; duplicate email rejected;
  created active with must_change_password=true); list users without any password data;
  deactivate (soft, sets active=false, deactivated_at, increments session_version); cannot
  deactivate self or the last active admin.
- Password change: requires current password, new password + confirmation; new must satisfy policy
  and differ from current; on success clears must_change_password, increments session_version,
  signs the user out and sends them to /login.
- Seed: yarn db:seed-admin reads ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD, validates policy, creates
  admin with must_change_password=true, idempotent (no change if email exists), clear error if vars
  missing.
- DB module: DATABASE_URL -> PostgreSQL driver; absent and not production -> PGlite; production
  without DATABASE_URL or AUTH_SECRET -> fail fast at startup.
- Security headers: X-Frame-Options DENY, X-Content-Type-Options nosniff, Referrer-Policy
  strict-origin-when-cross-origin, HSTS in production.
- All forms validated with Zod on the server; UI text in pt-BR; code identifiers in English.
- Publishing: .github/workflows/ci.yml on pull_request (yarn install --frozen-lockfile, yarn
  verify); .github/workflows/publish.yml on push to main (same verify, then build multi-stage
  Dockerfile on node:22-bookworm-slim, Next standalone output, non-root user, push to ghcr.io with
  tags <sha> and latest using GITHUB_TOKEN). Container runs pending Drizzle migrations at startup,
  then starts the server. Provide .env.example with every variable. Agents never push, merge, tag
  or trigger workflows.
- yarn verify = lint + typecheck + test + build, must be green with the test count checked.

Tests= Vitest with in-memory PGlite and migrations applied per suite; fake clock instead of real
waits. Cover: successful login; identical response for wrong password, unknown email and inactive
user; lockout at the 5th failure, rejection with correct password while locked, no extension during
lock, unlock after 15 min, reset on success; lockout behaves the same for unknown emails; argon2id
hash format and no plaintext stored; idle (30 min) and absolute (8 h) expiry logic; requireUser
rejects inactive user and stale session_version; forced redirect to /trocar-senha; requireAdmin
rejects member on pages and on every admin Server Action; create user validation and duplicate
email; deactivate blocks login and revokes sessions; cannot deactivate self or last admin; password
change rules and session revocation; seed idempotency; /api/health returns 200.

Out-of-scope= password recovery by email, admin password reset, reactivate/edit/delete users, role
change, 2FA/SSO, persisted audit log, per-IP rate limiting, browser E2E tests, business content on
the dashboard, provisioning the runtime platform (server, managed DB, DNS, TLS).
```

## Testes

Fluxo principal:

- Admin inicial criado pelo comando entra, é forçado a trocar a senha, entra de novo com a nova
  senha e chega ao painel com acesso à administração.
- Admin cadastra um `member` com senha provisória; o member entra, é forçado a trocar a senha e,
  após novo login, vê só o painel.
- Admin desativa o member; o member é derrubado na requisição seguinte e não consegue entrar de
  novo (mensagem neutra).
- Sessão expira após 30 minutos sem uso e após 8 horas mesmo com uso contínuo (relógio simulado).
- Pull request roda o CI; merge na `main` publica a imagem com a tag do commit.

Regressões críticas:

- Mesma mensagem, mesmo código HTTP para senha errada, e-mail inexistente e usuário desativado.
- 5 falhas bloqueiam por 15 minutos, inclusive com senha correta; o bloqueio não se prolonga e
  funciona igual para e-mail inexistente.
- `member` recebe 403 na área de administração e tem as Server Actions administrativas recusadas
  quando chamadas diretamente.
- Nenhuma senha em texto puro no banco; o hash começa com `$argon2id$`.
- Usuário com troca pendente não acessa nenhuma rota além da troca de senha e do "Sair".
- Admin não consegue desativar a si mesmo nem o último admin ativo.
- Produção sem `DATABASE_URL` ou `AUTH_SECRET` não inicia.

## DoD

[] Todos os RF e RNF atendidos e cobertos por testes automatizados.
[] `yarn verify` verde (lint, typecheck, testes e build), com a contagem de testes conferida na saída.
[] Migração do Drizzle versionada e aplicável em banco vazio.
[] Comando `yarn db:seed-admin` documentado e idempotente.
[] `.env.example` com todas as variáveis, sem valores reais.
[] Workflows `ci.yml` e `publish.yml` e `Dockerfile` presentes e coerentes com a seção Solução.
[] `README.md` da aplicação com arquitetura, comandos, variáveis e regras de segurança.
[] `solution-summary.md` atualizado pela execução, com desvios desta descrição registrados.
[] Nenhum segredo, senha ou hash real commitado.
[] Nenhum push, merge, tag ou disparo de workflow feito por agente.

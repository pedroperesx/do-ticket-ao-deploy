# Revisão de código — TKT-1024: Sistema com controle de acesso via login e senha

- **Branch:** `TKT-1024/sistema-controle-acesso-login-senha`
- **Escopo:** `git diff main...HEAD`: 104 arquivos, 21 commits (`8b02ac6` artefatos de design e
  plano → `d6d8a87` … `097b2e6` as 18 tarefas → `bc931de` resumo → `0e6405d` GMUD).
- **Entradas lidas:** `description.md`, `action-plan.md`, `solution-summary.md`, `gmud.md`.
- **Nada publicado:** sem push, merge, tag, release ou disparo de workflow.

## Método

Busca em 7 ângulos (requisitos, autenticação, autorização, entrada, segredos e configuração,
publicação, testes), com atenção especial aos pontos de maior risco: Server Actions de admin
chamadas diretamente, invalidação de sessão (`session_version`), enumeração de e-mail, bloqueio por
tentativas sob concorrência, `callbackUrl`, CSRF, defaults inseguros, workflows e `Dockerfile`.
Cada candidato foi verificado com um teste escrito **antes** da correção (e visto falhar) ou
descartado pela leitura do código, incluindo o código das bibliotecas em `node_modules`
(`@auth/core`, `next`).

**Números:** 7 ângulos → 20 candidatos → **3 confirmados**, 6 plausíveis, 11 descartados.

## Achados confirmados

### 🟠 Alto — Bloqueio por tentativas contornável com requisições simultâneas (RF-3)

- **Onde:** `src/server/auth/auth-service.ts`. A leitura do bloqueio (l. 37–45 da versão
  revisada) e a contagem da falha (`registerFailure`, l. 92–107) eram comandos separados, com
  a verificação argon2 entre eles.
- **Cenário:** 12 `POST` de login simultâneos para o mesmo e-mail → todos leem `locked_until`
  nulo antes de qualquer falha ser gravada → **12 senhas testadas** numa janela que deveria
  permitir 5, e `locked_until` regravado a cada falha acima de 5. Com mais paralelismo, o
  atacante testa centenas de senhas a cada 15 min. O `solution-summary.md` e a GMUD registravam
  isso como "pode passar um pouco de 5"; o teste mostrou que não há limite.
- **Correção:** a tentativa agora é **reservada antes da verificação do hash**, num único
  `INSERT … ON CONFLICT DO UPDATE … WHERE locked_until IS NULL AND failed_count < 5 RETURNING`.
  Sem linha devolvida, a resposta é `locked`, igual para e-mail existente e inexistente. A falha
  que usa a 5ª reserva grava o bloqueio uma única vez (`WHERE locked_until IS NULL`, sem
  prolongar), e o sucesso apaga o registro, como antes. Para que uma requisição interrompida
  entre a 5ª reserva e a gravação do bloqueio não deixe o e-mail preso para sempre, tentativas
  esgotadas sem bloqueio gravado também expiram após 15 min.
- **Testes** (`tests/server/auth/auth-service.test.ts`): "tentativas simultâneas não verificam
  mais senhas do que o limite" (falhava com 12 verificações), "tentativas simultâneas além do
  limite não prolongam o bloqueio" (falhava com `failed_count` 8) e "tentativas esgotadas sem
  bloqueio gravado expiram após 15 min". Os 12 testes de bloqueio que já existiam continuam
  verdes.
- **Commit:** `de00356`.

### 🟡 Médio — Laço de redirecionamento com sessão revogada (RF-4, RF-10, RF-12)

- **Onde:** `src/server/auth/guards.ts:52` (`redirect('/login')` para sessão recusada no banco)
  combinado com `src/server/auth/proxy-decision.ts:19` (com sessão em `/login`, vai para
  `/painel`).
- **Cenário:** o admin desativa um usuário, ou o usuário troca a senha em outro dispositivo. O
  JWT antigo continua válido no cookie, porque o proxy não consulta o banco. Então `/painel` →
  `requireUser` → `/login` → proxy → `/painel` → … e o navegador para em
  `ERR_TOO_MANY_REDIRECTS`. Cada volta passa pelo proxy e renova `lastActivityAt`, então o laço
  dura até o limite absoluto de 8 h. Nesse tempo, a pessoa que trocou a senha não consegue entrar
  com a nova senha naquele navegador (contraria "ele entra de novo com a nova senha" do RF-12 e
  "sessão expirada leva à tela de login" do RF-4). A segurança não foi afetada: as guardas
  recusavam corretamente.
- **Correção:** as guardas mandam a sessão recusada pelo banco para a nova rota
  `GET /sessao-encerrada` (`src/app/sessao-encerrada/route.ts`). A rota confere a revogação no
  banco (`hasRevokedSession()`), chama `signOut` para apagar o cookie e leva ao `/login`. Ela só
  apaga o cookie se o banco confirmar a revogação, então um link de outro site não consegue
  deslogar uma sessão válida. Sem nenhuma sessão, o destino continua `/login`.
- **Testes:** `tests/server/auth/guards.test.ts` "sessão revogada … não entra em laço de
  redirecionamento com o proxy" (falhava: `expected '/painel' to be null`), e
  `tests/app/session-revoked-route.test.ts` (4 testes: desativado, versão antiga, sessão válida
  preservada, sem sessão). Três testes que esperavam `/login` para sessão revogada passaram a
  esperar `/sessao-encerrada`.
- **Commit:** `463a41d`.

### 🔵 Baixo — `packages: write` concedido também ao job `verify` (publicação)

- **Onde:** `.github/workflows/publish.yml:7-9`. A permissão estava no nível do workflow.
- **Cenário:** o job `verify` roda `yarn install` e `yarn verify`, o que executa scripts de
  dependências de terceiros, com um `GITHUB_TOKEN` capaz de publicar ou sobrescrever imagens no
  GHCR. Uma dependência comprometida poderia publicar uma imagem `latest` sem passar pelo build
  do `Dockerfile`.
- **Correção:** o workflow fica com `contents: read`, e só o job `image` declara
  `contents: read` + `packages: write`.
- **Teste:** `tests/publishing/publishing.test.ts` "publish.yml dá packages: write só ao job
  image" (falhava antes da correção).
- **Commit:** `2eb9386`.

## Plausíveis (não corrigidos; para o dev decidir)

- **Força bruta da senha atual em `/trocar-senha`:** `password-change-service.ts:52` não conta
  tentativas. Quem tem uma sessão (por exemplo, roubada) pode testar senhas atuais sem limite e
  descobrir a senha, o que lhe dá acesso que sobrevive ao fim da sessão. Exige sessão válida.
  Sugestão: ticket próprio, reaproveitando `login_attempts`.
- **`trustHost: true` sem `AUTH_URL` obrigatória** (`src/auth.config.ts:13`): o Auth.js monta as
  URLs a partir de `Host`/`X-Forwarded-Host`. Só é seguro atrás de um proxy reverso que reescreva
  esses cabeçalhos. Recomenda-se definir `AUTH_URL` em produção (está documentada como opcional).
- **Força do `AUTH_SECRET` não validada** (`src/server/env.ts:39`): só a presença é exigida.
  Um segredo curto seria aceito.
- **Actions fixadas por tag (`@v7`, `@v4`) e não por SHA, e `actions/checkout` com
  `persist-credentials` padrão:** é endurecimento de cadeia de suprimentos. As versões também não
  puderam ser conferidas nesta máquina e serão validadas no primeiro run.
- **`Dockerfile` não construído** (máquina sem Docker): a base não está fixada por digest, e não
  foi possível conferir se o rastreamento do `standalone` inclui `drizzle-orm/postgres-js/migrator`
  e `postgres`, importados dinamicamente na inicialização. O primeiro run do `publish.yml` e o
  smoke da GMUD validam isso.
- **Desativação mútua simultânea de dois admins** (`user-service.ts:99-114`): os dois
  `SELECT … FOR UPDATE` podem gerar deadlock, e uma das ações termina com erro 500. A regra do
  "último admin" se mantém (o outro lado vê 2 admins ativos e prossegue), mas a mensagem ao
  usuário não é clara.

## Descartados (provado pela leitura)

- **Server Actions de admin chamadas diretamente:** `createUserAction` e `deactivateUserAction`
  chamam `requireAdmin()` antes de ler o `FormData`. Há testes para member (403), sem sessão e
  troca pendente.
- **Usuário desativado ou troca de senha com sessão válida:** `evaluateAccess` compara `active` e
  `session_version` do banco a cada requisição. Desativação e troca incrementam a versão (testado).
- **Enumeração por mensagem ou código:** senha errada, e-mail inexistente e inativo devolvem o
  mesmo `invalid_credentials`. O bloqueio devolve `locked` para qualquer e-mail (testado).
- **Enumeração por tempo:** a verificação contra o hash fictício (mesmos parâmetros argon2) roda
  quando o e-mail não existe. Durante o bloqueio, nenhum hash é verificado, seja o e-mail
  existente ou não.
- **Redirect aberto (`callbackUrl`):** `loginAction` usa `redirectTo: '/painel'` fixo, e a página
  não lê `callbackUrl`. Na rota REST do Auth.js, o callback `redirect` padrão
  (`@auth/core/lib/init.js:13`) só aceita caminho relativo ou a mesma origem. `//evil.com` vira
  `<baseUrl>//evil.com`.
- **CSRF em Server Actions:** o Next compara `Origin` com `Host`/`X-Forwarded-Host` e aborta se
  diferirem (`next/dist/server/app-render/action-handler.js:436-456`). O cookie é `SameSite=Lax`.
  A rota REST do Auth.js exige o token CSRF próprio.
- **Sessão expirada sem limpeza do cookie:** com `jwt` devolvendo `null`, o Auth.js apaga o cookie
  (`@auth/core/lib/actions/session.js:34-61`).
- **Injeção de SQL:** só o query builder do Drizzle. Os `sql\`\`` usam apenas referências de
  coluna.
- **XSS:** não há `dangerouslySetInnerHTML`, e o React escapa nome e e-mail na listagem.
- **Segredos no repositório ou em log:** `.env.example` não traz valores reais (`ADMIN_PASSWORD`
  vazio), o hash fictício não é segredo, os logs de inicialização não incluem a senha e o
  `.dockerignore` exclui `.env*`.
- **Gatilhos dos workflows:** `ci.yml` usa `pull_request` (e não `pull_request_target`) com
  `contents: read`. `publish.yml` só roda em `push` na `main`, sem `workflow_dispatch` e com
  `image` dependente de `verify`. O `Dockerfile` roda como `USER node` e não contém segredos.

## Testes

- `yarn verify` (`env -u DATABASE_URL -u AUTH_SECRET`) verde: lint sem erros, typecheck sem erros,
  **`Test Files 26 passed (26)` e `Tests 127 passed (127)`** (eram 118: +3 de bloqueio, +1 de
  guarda, +4 da rota `/sessao-encerrada`, +1 de workflow) e build `✓ Compiled successfully` com a
  nova rota `ƒ /sessao-encerrada`.
- Ramo crítico que continua sem teste automatizado: a imagem Docker e o driver `postgres-js`
  contra PostgreSQL real (limitação da máquina, já registrada na GMUD).

## Observação sobre artefatos anteriores

A GMUD (`gmud.md`, item "Contagem de tentativas não transacional") e o `solution-summary.md`
("Limitações conhecidas") descrevem como limitação aceita o defeito corrigido no primeiro achado.
Com a correção, esse item deixa de valer. Pela regra 3 do `AGENTS.md`, os artefatos de outras
etapas não foram reescritos. Na mesma GMUD, o pré-requisito "permissão `packages: write`"
continua correto: a permissão agora fica só no job `image`.

## Parecer

**PRONTA PARA REVISÃO DO DEV**, com as 3 correções acima aplicadas e testadas.

O dev deve olhar com atenção:

1. A nova lógica de reserva de tentativas em `src/server/auth/auth-service.ts`: o contador agora
   inclui as tentativas em andamento, e uma requisição além da 5ª, simultânea às demais, recebe
   `locked` mesmo antes de o bloqueio ser gravado.
2. A rota `GET /sessao-encerrada` e a mudança de destino das guardas para sessão revogada.
3. Os plausíveis, principalmente a força bruta da senha atual na troca de senha e a definição de
   `AUTH_URL` em produção com `trustHost: true`.
4. O primeiro run do `publish.yml` (build da imagem, versões das actions, `standalone` com o
   migrator do `postgres-js`), que não pôde ser exercitado nesta máquina.

A aprovação para publicação é do dev.

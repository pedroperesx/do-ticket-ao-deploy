# GMUD - Sistema com controle de acesso via login e senha (TKT-1024)

**Nível de impacto: baixo.** É um sistema novo, ainda sem usuários nem dados, isolado em banco e
contêiner próprios, e o rollback se resume a parar o contêiner e, se preciso, remover duas tabelas
vazias.

## Contexto e objetivo

A Coordenação de Operações pediu um sistema interno em que só pessoas autorizadas entram, com
e-mail e senha. Hoje esse sistema não existe.

O objetivo da mudança é colocar no ar a primeira versão da aplicação: login, perfis `admin` e
`member`, administração de usuários (cadastrar, listar, desativar), troca de senha obrigatória no
primeiro acesso, bloqueio após tentativas erradas e expiração de sessão. A mudança também
introduz a publicação automática da imagem de contêiner a cada merge na `main`.

## Escopo

Dentro do escopo:

- Aplicação Next.js 16 nova na raiz do repositório, com Auth.js v5 (sessão JWT), Drizzle ORM e
  PostgreSQL.
- Esquema de banco novo, criado pela migração `drizzle/0000_organic_wolverine.sql`.
- Criação opcional do primeiro administrador na inicialização do contêiner.
- `Dockerfile` e dois workflows do GitHub Actions: `ci.yml` (pull request) e `publish.yml` (push na
  `main`).

Fora do escopo:

- Provisionamento da plataforma de execução (servidor, banco gerenciado, DNS, TLS). O
  `publish.yml` publica a imagem no GHCR, mas não implanta o contêiner em nenhum ambiente.
- Recuperação e redefinição de senha, reativação, edição, exclusão e troca de perfil de usuários,
  2FA/SSO, auditoria persistida, limitação de tentativas por IP.

Nenhum sistema existente é alterado. Fora a aplicação nova, o único arquivo pré-existente
modificado é o `.gitignore`.

## Mudanças implementadas

Banco de dados (migração `0000_organic_wolverine.sql`, aplicável em banco vazio):

| Objeto | Tipo | Campos e restrições principais |
|---|---|---|
| `user_role` | enum | `admin`, `member` |
| `users` | tabela | `id` uuid PK (`gen_random_uuid()`), `name`, `email` único, `password_hash`, `role`, `active` (padrão `true`), `must_change_password` (padrão `true`), `session_version` (padrão `1`), `created_at`, `updated_at`, `deactivated_at`; `CHECK (email = lower(trim(email)))` |
| `login_attempts` | tabela | `email` PK, `failed_count` (padrão `0`), `locked_until`, `last_failed_at`; `CHECK (email = lower(trim(email)))` |

O migrator do Drizzle também cria o schema `drizzle` com a tabela de controle
`__drizzle_migrations`.

Aplicação:

- Senhas guardadas com argon2id (19456 KiB, t=2, p=1). E-mail inexistente também executa
  verificação de hash, para o tempo de resposta não revelar quem tem conta.
- Bloqueio de 15 minutos após 5 tentativas erradas para o mesmo e-mail, com mensagem neutra.
- Sessão expira após 30 minutos sem uso e, em qualquer caso, 8 horas após o login. Cookie
  `httpOnly`, `SameSite=Lax` e `Secure` em produção.
- Desativação de usuário e troca de senha incrementam `session_version`, o que invalida as sessões
  abertas na requisição seguinte.
- Cabeçalhos de segurança em todas as rotas e endpoint público `/api/health`, que responde
  `200 {"status":"ok"}`.

Inicialização (`src/instrumentation.ts` e `src/server/startup.ts`), a cada subida do contêiner:

- Valida o ambiente: em produção, sem `DATABASE_URL` ou `AUTH_SECRET`, a aplicação não sobe e
  registra "Configuração inválida: defina DATABASE_URL e AUTH_SECRET para iniciar em produção.".
- Aplica as migrações pendentes e registra "Migrações aplicadas (postgres).".
- Se `ADMIN_EMAIL`, `ADMIN_NAME` e `ADMIN_PASSWORD` estiverem todas definidas, cria o primeiro
  administrador com troca de senha obrigatória. É idempotente: se o e-mail já existir, nada muda.

Publicação:

- `Dockerfile` multi-stage com `node:22-bookworm-slim`, saída `standalone`, cópia da pasta
  `drizzle/`, execução como usuário `node` (não root), porta 3000 e `HEALTHCHECK` em
  `/api/health` (intervalo 30 s, início após 20 s, 3 tentativas).
- `ci.yml`: em pull request para a `main`, roda `yarn install --frozen-lockfile` e `yarn verify`
  (lint, typecheck, testes e build).
- `publish.yml`: em push na `main`, repete a verificação e, se passar, constrói e envia a imagem
  para `ghcr.io/<repositório>` com as tags `sha-<commit completo>` e `latest`, autenticando só com o
  `GITHUB_TOKEN`.

Variáveis de ambiente (documentadas em `.env.example`):

- `DATABASE_URL`: obrigatória em produção. Conexão PostgreSQL.
- `AUTH_SECRET`: obrigatória em produção. Gerar com `openssl rand -base64 32`.
- `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD`: opcionais, só para criar o primeiro
  administrador. A senha precisa ter de 12 a 128 caracteres e ser diferente do e-mail.
- `AUTH_URL`: opcional, URL pública quando atrás de proxy reverso (lida pelo próprio Auth.js).
- `PGLITE_DATA_DIR`: só desenvolvimento. Em produção não é usada.

## Impacto esperado

- Usuários afetados: nenhum hoje. Quem passa a usar o sistema são as pessoas da Coordenação de
  Operações que o administrador cadastrar.
- Outros sistemas: nenhum. O banco é dedicado e não há integração com outra aplicação.
- Repositório: a partir do merge, todo pull request para a `main` passa pelo `ci.yml` e todo push na
  `main` gera uma imagem nova no GHCR.
- Infraestrutura: um contêiner Node 22 e um banco PostgreSQL, a serem provisionados pelo time
  responsável pela plataforma.

## Riscos e mitigação

- **Imagem Docker nunca foi construída** (a máquina de desenvolvimento não tem Docker). Mitigação:
  a primeira execução do `publish.yml` após o merge constrói a imagem; se falhar, nada é publicado
  e nenhum ambiente é afetado. O `yarn build` com saída `standalone` passou localmente.
- **Driver `postgres-js` não foi testado contra PostgreSQL real** (testes usam PGlite). Mitigação:
  o driver e o migrator são os oficiais do Drizzle 0.45.4; a primeira subida em homologação ou
  produção registra "Migrações aplicadas (postgres)." ou falha antes de aceitar tráfego, e o
  `HEALTHCHECK` marca o contêiner como não saudável.
- **Migração concorrente com várias réplicas.** As migrações rodam na inicialização de cada
  contêiner. Mitigação: subir uma réplica por vez; se a plataforma exigir várias réplicas
  simultâneas, a migração precisa virar um passo separado antes do deploy (não implementado).
- **Primeiro administrador não criado em silêncio.** Se alguma `ADMIN_*` estiver inválida (por
  exemplo, senha com menos de 12 caracteres), a aplicação sobe mesmo assim e só registra "Seed do
  administrador ignorado: ... inválido(s).". Mitigação: conferir no log a linha "Administrador
  criado." na primeira subida (ver `Validação`); se faltar, corrigir a variável e reiniciar.
- **Senha provisória do admin exposta na configuração.** Mitigação: o admin é obrigado a trocá-la
  no primeiro acesso; depois disso as três `ADMIN_*` devem ser removidas da plataforma.
- **`AUTH_SECRET` fraco ou vazado** permitiria forjar sessões. Mitigação: gerar com
  `openssl rand -base64 32`, guardar como segredo da plataforma e nunca em arquivo versionado.
- **Bloqueio intencional de uma conta.** Sem limitação por IP, quem conhece um e-mail pode mantê-lo
  bloqueado repetindo tentativas a cada 15 minutos. Mitigação: limitação aceita no escopo; se
  ocorrer, tratar com limitação por IP no proxy reverso ou em ticket próprio.
- **Contagem de tentativas não transacional.** Tentativas simultâneas podem passar um pouco de 5
  antes do bloqueio. Mitigação: o bloqueio é gravado logo em seguida; impacto baixo.
- **Log a cada login recusado** (`[auth][error] CredentialsSignin`, sem e-mail nem senha).
  Mitigação: não expõe dado pessoal; filtrar no agregador de logs se gerar ruído.

## Plano de rollback

Tempo estimado: 10 minutos sem limpeza de banco, 15 minutos com limpeza.

Como não existe versão anterior em produção, desfazer a mudança é tirar o sistema do ar:

1. Parar e remover o contêiner da aplicação na plataforma de execução. A partir daqui o sistema
   fica indisponível, sem efeito em outros sistemas (cerca de 5 minutos).
2. Se a decisão for desfazer também o banco, executar no PostgreSQL da aplicação, com backup antes
   se já houver usuários cadastrados (cerca de 5 minutos):
   `DROP TABLE IF EXISTS login_attempts, users; DROP TYPE IF EXISTS user_role; DROP SCHEMA IF EXISTS drizzle CASCADE;`
3. No repositório, reverter o merge com um novo pull request de revert para a `main`, aprovado pelo
   dev. O `publish.yml` vai gerar nova imagem `latest` a partir do revert; quem implanta não deve
   subi-la (cerca de 5 minutos, em paralelo aos passos 1 e 2).

Em versões futuras, o rollback de aplicação passa a ser reimplantar a imagem anterior pela tag
`sha-<commit>`, sem mexer no banco enquanto não houver migração destrutiva.

## Validação

Execute logo após subir o contêiner, nesta ordem:

1. Log de inicialização. Resultado esperado: as linhas "Migrações aplicadas (postgres)." e, na
   primeira subida com as `ADMIN_*`, "Administrador criado."; nenhuma linha "Configuração
   inválida" nem "Seed do administrador ignorado".
2. `GET /api/health`. Resultado esperado: HTTP 200 com corpo `{"status":"ok"}` e cabeçalho
   `X-Frame-Options: DENY`; estado do contêiner `healthy`.
3. Acessar `/painel` sem sessão. Resultado esperado: redirecionamento (HTTP 307) para `/login`.
4. Entrar com e-mail e senha errada. Resultado esperado: mensagem "E-mail ou senha inválidos.".
5. Entrar com o admin inicial e a senha provisória. Resultado esperado: redirecionamento para
   `/trocar-senha`; após a troca, volta ao `/login` e o login com a nova senha leva ao `/painel`.
6. Em `/admin/usuarios`, cadastrar um usuário `member` de teste e entrar com ele em outra janela
   anônima. Resultado esperado: o `member` é forçado a trocar a senha e, depois, acessar
   `/admin/usuarios` mostra "Acesso negado" (HTTP 403).
7. Desativar o usuário de teste com o admin. Resultado esperado: a sessão aberta do `member` cai na
   próxima requisição e um novo login dele recebe "E-mail ou senha inválidos.".
8. Remover `ADMIN_EMAIL`, `ADMIN_NAME` e `ADMIN_PASSWORD` da plataforma e reiniciar. Resultado
   esperado: a aplicação sobe normalmente, sem linha de criação de administrador.

## Dependências

- **Aprovação do dev.** A publicação só acontece depois que o dev revisa os artefatos e o diff e
  faz o merge da branch `TKT-1024/sistema-controle-acesso-login-senha` na `main`. Nenhum agente
  faz push, merge, tag, release ou dispara workflow; o `publish.yml` só roda a partir desse merge.
- **Revisão de código** (etapa 5 do pipeline) concluída antes do merge.
- **Repositório no GitHub** com GitHub Actions habilitado e permissão `packages: write` para o
  `GITHUB_TOKEN` (declarada no `publish.yml`).
- **Plataforma de execução de contêiner** capaz de baixar a imagem do GHCR. Premissa: o pacote
  nasce privado no GHCR, então a plataforma precisa de credencial de leitura; o time responsável
  é o de Infraestrutura/Plataforma, já que o ticket não indica outro.
- **PostgreSQL dedicado** acessível pelo contêiner, com usuário que possa criar tipo, tabelas e
  schema (necessário para a migração inicial e para `gen_random_uuid()`, nativo a partir do
  PostgreSQL 13). Premissa: PostgreSQL 13 ou superior.
- **Segredos configurados na plataforma:** `DATABASE_URL`, `AUTH_SECRET` e, só na primeira subida,
  as três `ADMIN_*`. `AUTH_URL` se houver proxy reverso.
- **TLS na frente da aplicação.** Em produção o cookie de sessão é `Secure` e só trafega em HTTPS.
- **Uma réplica por vez** durante cada atualização, por causa da migração na inicialização.
- **Alternativa para criar o admin** sem as `ADMIN_*` no contêiner: a partir de um checkout do
  repositório com dependências de desenvolvimento instaladas (`yarn install`) e acesso ao banco,
  rodar `ADMIN_EMAIL=… ADMIN_NAME=… ADMIN_PASSWORD=… DATABASE_URL=… yarn db:seed-admin`. Esse
  comando usa `tsx` e não está disponível dentro da imagem.
- **Janela de implantação.** Premissa: não é necessária janela de manutenção, porque não há
  usuários ativos; a implantação pode ocorrer em horário comercial pelo time responsável pela
  plataforma, com o dev disponível para acompanhar a validação.

## Critérios de aceite

- `ci.yml` verde no pull request e `publish.yml` verde após o merge, com a imagem publicada no GHCR
  nas tags `sha-<commit>` e `latest`.
- Contêiner sobe com `DATABASE_URL` e `AUTH_SECRET`, aplica a migração e fica `healthy`.
- Todos os passos da seção `Validação` com o resultado esperado.
- Primeiro administrador criado, senha provisória trocada e variáveis `ADMIN_*` removidas da
  plataforma.
- Nenhum outro sistema afetado.

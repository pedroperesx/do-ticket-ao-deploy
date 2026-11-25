# do-ticket-ao-deploy

**Do chamado aberto ao código pronto para publicar em 45 minutos**, com cinco agentes de IA, cada
um responsável por uma etapa do processo de desenvolvimento. No fim, quem decide é uma pessoa.

Este repositório é uma demonstração prática de desenvolvimento assistido por IA. O ticket pedia um
sistema real, e o sistema está aqui: login por e-mail e senha, perfis, administração de usuários,
bloqueio por tentativas, expiração de sessão e publicação automatizada por GitHub Actions.

## O cenário

A Coordenação de Operações abriu o chamado
[**TKT-1024 — Sistema com controle de acesso via login e senha**](docs/tickets/TKT-1024/ticket.md):

> Precisamos de um sistema interno em que só pessoas autorizadas consigam entrar, usando e-mail e
> senha. Administradores cadastram e desativam usuários; usuários comuns veem só o painel. Senhas
> não podem ficar legíveis, tentativas erradas devem bloquear o acesso por um tempo, a sessão expira
> sozinha e a troca de senha é obrigatória no primeiro acesso. A publicação deve ser automatizada.

O texto acima é tudo o que os agentes receberam. Os números (quantas tentativas, quanto tempo,
tamanho de senha, parâmetros do argon2id) foram decididos pelo agente de design e registrados como
premissas.

## O pipeline

```mermaid
flowchart LR
  T[Ticket] --> D[1. Design da solução]
  D --> P[2. Plano de ação]
  P --> E[3. Execução]
  E --> G[4. GMUD]
  G --> R[5. Revisão de código]
  R --> H{{6. Revisão final do dev}}
  H -- aprova e faz merge --> W[GitHub Actions publica a imagem]
  H -- pede ajuste --> E
```

| # | Etapa | Agente | Artefato | Tempo |
|---|---|---|---|---|
| 1 | Design da solução | [`solution-design`](.claude/agents/solution-design.md) | [`description.md`](docs/tickets/TKT-1024/description.md): 14 requisitos funcionais, 10 não funcionais, decisões e premissas | **2 min 13 s** |
| 2 | Plano de ação | [`action-plan`](.claude/agents/action-plan.md) | [`action-plan.md`](docs/tickets/TKT-1024/action-plan.md): 18 tarefas, versões conferidas no registro npm, rastreabilidade requisito → tarefa → teste | **6 min 00 s** |
| 3 | Execução | [`executor`](.claude/agents/executor.md) | código, 20 commits (um por tarefa) e [`solution-summary.md`](docs/tickets/TKT-1024/solution-summary.md) com 15 desvios do plano registrados | **25 min 33 s** |
| 4 | GMUD | [`gmud`](.claude/agents/gmud.md) | [`gmud.md`](docs/tickets/TKT-1024/gmud.md): baixo impacto, rollback em 10–15 min, 5 divergências entre o resumo e o código apontadas | **1 min 46 s** |
| 5 | Revisão de código | [`code-reviewer`](.claude/agents/code-reviewer.md) | [`review.md`](docs/tickets/TKT-1024/review.md): 20 candidatos → 3 confirmados e corrigidos com teste, 6 plausíveis, 11 descartados | **6 min 48 s** |
| | **Total** | | soma das etapas: 42 min 20 s · do início do design ao fim da revisão: **45 min 17 s** | |
| 6 | **Revisão final e publicação** | **dev** | merge na `main` → workflow [`publish.yml`](.github/workflows/publish.yml) | — |

Os tempos foram medidos pelos próprios agentes, que chamam [`scripts/stage.sh`](scripts/stage.sh)
como primeira e última ação. O relatório está em
[`timing.md`](docs/tickets/TKT-1024/timing.md) e o registro bruto em
[`timing.csv`](docs/tickets/TKT-1024/timing.csv).

### Regras do pipeline

- **Modo autônomo:** nenhum agente pede confirmação. Onde o ticket é vago, o agente escolhe a
  opção mais segura e registra a escolha em `Premissas`. Errar uma premissa custa pouco na
  revisão do dev; uma etapa parada esperando resposta custa a agilidade inteira.
- **Uma etapa por agente,** cada uma com entrada e saída definidas. Quem encontra erro no artefato
  anterior corrige no seu e registra. A GMUD, por exemplo, apontou que a "publicação automática"
  termina no registro de imagens, e não num ambiente rodando.
- **O agente nunca publica.** `git push`, merge, tag, release e disparo de workflow são proibidos
  no [`AGENTS.md`](AGENTS.md) e negados em [`.claude/settings.json`](.claude/settings.json). O
  revisor de código termina o parecer com: *"A aprovação para publicação é do dev."*

## O que a revisão de código encontrou

Com 118 testes verdes ao fim da execução, o revisor ainda achou:

- 🟠 **Bloqueio por tentativas contornável com requisições simultâneas.** 12 logins em paralelo
  testavam 12 senhas contra um limite de 5. A execução tinha registrado isso como "limitação
  aceita", mas na prática não havia limite. A correção reserva a tentativa num comando atômico
  antes de verificar a senha.
- 🟡 **Laço de redirecionamento com sessão revogada.** Um usuário desativado, ou que trocou a
  senha em outro aparelho, ficava preso entre `/painel` e `/login`.
- 🔵 **Permissão de publicar imagens no job errado.** O job que roda `yarn install` com scripts de
  terceiros recebia `packages: write`.

Cada achado foi reproduzido por um teste **antes** da correção (127 testes no fim). Os 11
descartados incluem enumeração de e-mail, redirect aberto, CSRF e chamada direta das ações de
admin, cada um com a justificativa no relatório.

## Revisão final do dev (etapa 6)

O que o revisor pediu atenção, e que só uma pessoa deve aprovar:

1. A nova reserva atômica de tentativas em `src/server/auth/auth-service.ts`.
2. A rota `GET /sessao-encerrada` e a mudança de destino das guardas.
3. Os plausíveis não corrigidos, principalmente: a troca de senha não limita tentativas da senha
   atual, e convém tornar `AUTH_URL` obrigatória em produção.
4. A GMUD e o `solution-summary.md` ainda descrevem a concorrência do bloqueio como limitação
   aceita. A correção veio depois deles, na revisão.
5. O primeiro run do `publish.yml`: a imagem Docker não pôde ser construída aqui (máquina sem
   Docker), e as actions estão fixadas por tag, não por SHA.

Com o ok, o dev abre o pull request da branch `TKT-1024/sistema-controle-acesso-login-senha`. O
[`ci.yml`](.github/workflows/ci.yml) roda a verificação no PR, e o merge na `main` dispara o
[`publish.yml`](.github/workflows/publish.yml): verificação completa, seguida da imagem no GitHub
Container Registry com as tags do SHA e `latest`. O job que publica é o único com permissão de
escrita.

## A aplicação

Next.js 16 + React 19, Auth.js v5 (credenciais e JWT), Drizzle ORM com PostgreSQL em produção e
PGlite em desenvolvimento e testes, argon2id, Tailwind v4 com componentes no estilo shadcn/ui,
Zod e Vitest.

```bash
nvm use && yarn install
yarn verify                 # lint + typecheck + 127 testes + build
ADMIN_EMAIL=admin@exemplo.com ADMIN_NAME=Admin ADMIN_PASSWORD='uma-senha-longa' yarn db:seed-admin
yarn dev                    # http://localhost:3000 (PGlite local, sem Docker)
```

Arquitetura, rotas, variáveis de ambiente, regras de segurança e implantação em
[`docs/aplicacao.md`](docs/aplicacao.md).

## Como rodar o pipeline em outro ticket

Crie `docs/tickets/<TICKET>/ticket.md` e, no Claude Code, peça para rodar os agentes em sequência:
`solution-design` → `action-plan` → `executor` → `gmud` → `code-reviewer`. Depois, gere o tempo
com `node scripts/timing-report.mjs <TICKET>`.

## Origem

Os agentes partem de um fluxo que usei profissionalmente no VS Code (descrição de card, plano e
execução, e GMUD), reescrito do zero para o Claude Code. Nesta versão a execução virou uma etapa
separada, a revisão de código entrou como etapa nova e o modo é autônomo, com cronômetro. O mesmo
processo aparece em [fluxo-engine](https://github.com/pedroperesx/fluxo-engine),
[agente-voz-agencias](https://github.com/pedroperesx/agente-voz-agencias) e no
[ai-dev-playbook](https://github.com/pedroperesx/ai-dev-playbook).

## Licença

[MIT](LICENSE)

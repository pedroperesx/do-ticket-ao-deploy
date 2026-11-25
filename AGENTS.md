# do-ticket-ao-deploy — orientação para agentes

Este repositório demonstra um **pipeline de desenvolvimento assistido por IA**: um ticket aberto
num sistema de chamados passa por cinco agentes especializados até virar código revisado e pronto
para publicação. A última palavra é sempre de uma pessoa.

## Idioma

Converse e escreva documentação em **português (Brasil)**, com acentuação correta. Identificadores
de código em inglês.

## O pipeline

| # | Etapa | Agente (`.claude/agents/`) | Lê | Produz |
|---|---|---|---|---|
| 1 | Design da solução | `solution-design` | `ticket.md` | `description.md` |
| 2 | Plano de ação | `action-plan` | `description.md` | `action-plan.md` |
| 3 | Execução | `executor` | `action-plan.md` | código + `solution-summary.md` |
| 4 | GMUD | `gmud` | `solution-summary.md` | `gmud.md` |
| 5 | Revisão de código | `code-reviewer` | diff da branch + artefatos | `review.md` (+ correções) |
| 6 | **Revisão final e publicação** | **dev (humano)** | tudo acima | merge → workflow publica |

Todos os artefatos de um ticket ficam em `docs/tickets/<TICKET>/`.

## Regras do pipeline (valem para todos os agentes)

1. **Modo autônomo.** Os agentes **não pedem confirmação** nem fazem perguntas ao usuário durante
   as etapas 1–5. Quando faltar informação, decidem pela opção mais segura e conservadora e
   registram a decisão na seção `Premissas` do seu artefato, com o motivo. Uma premissa errada é
   barata de corrigir na revisão do dev; uma etapa parada esperando resposta não é.
2. **Cronômetro.** A primeira ação de cada agente é `scripts/stage.sh start <TICKET> <etapa>` e a
   última é `scripts/stage.sh end <TICKET> <etapa>`. Nunca edite `timing.csv` à mão.
3. **Uma etapa, um agente.** Cada agente faz só a sua etapa e confia no artefato da anterior. Se
   encontrar um erro no artefato anterior, registra e corrige no seu próprio, sem reescrever o
   artefato de outra etapa.
4. **O agente nunca publica.** É proibido `git push`, merge na `main`, criar tag ou release, ou
   disparar workflow. A etapa 6 é exclusivamente humana: o dev lê os artefatos, revisa o diff e,
   se aprovar, faz o merge, e o workflow de publicação roda a partir daí.
5. **Commits só na branch do ticket** (`<TICKET>/<slug>`), um por tarefa do plano, com
   `Co-Authored-By` da IA. A `main` não recebe commit de agente.
6. **Verificação real.** "Pronto" significa `yarn verify` verde, conferindo na saída a contagem de
   testes, não só o código de saída.

## Stack padrão da organização

Use esta stack em sistemas web novos, salvo motivo registrado em `Decisões`:

- Next.js 16 (App Router) + React 19 + TypeScript estrito
- Auth.js v5 (`next-auth@5`) com provedor de credenciais e sessão JWT
- Drizzle ORM + PostgreSQL; senhas com argon2id (`@node-rs/argon2`)
- Tailwind CSS v4 + componentes no estilo shadcn/ui; formulários validados com Zod
- Vitest para testes; Yarn 1 como gerenciador
- Esta máquina **não tem Docker nem PostgreSQL**: desenvolvimento e testes usam PGlite (Postgres
  embutido), e produção usa PostgreSQL real via `DATABASE_URL`.

## Limites de acesso

Agentes só leem e escrevem **dentro deste repositório**. Não consulte outros diretórios da máquina.

## O sistema do ticket TKT-1024

Aplicação Next.js com login por e-mail e senha, perfis `admin` e `member`, troca de senha
obrigatória no primeiro acesso, bloqueio após tentativas erradas e sessão com expiração. Detalhes
de arquitetura e comandos ficam no `README.md` da aplicação, escrito pela etapa de execução.

## Onde olhar

- `docs/tickets/TKT-1024/`: todos os artefatos, na ordem do pipeline, e `timing.md`.
- `.claude/agents/`: os cinco agentes.
- `.claude/skills/gmud-writing/`: padrão de redação de GMUD.
- `scripts/stage.sh` e `scripts/timing-report.mjs`: cronômetro e relatório de tempo.

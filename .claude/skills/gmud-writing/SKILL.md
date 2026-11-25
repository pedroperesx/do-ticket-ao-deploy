---
name: gmud-writing
description: Padrão de redação de GMUD (documento de gestão de mudança) — tom, vocabulário e headings para baixo e alto impacto. Use ao escrever, revisar ou atualizar qualquer gmud.md em docs/tickets/.
---

# Redação de GMUD

A GMUD é lida por quem aprova a mudança, não por quem a implementou. Ela precisa responder: o que
muda, quem é afetado, o que pode dar errado, como desfazer e como saber que deu certo.

## Público e tom

- **Baixo impacto:** avaliada por Tech Lead e/ou Engineering Manager. Tom técnico, com componentes
  e riscos precisos.
- **Alto impacto:** avaliada por Engenharia, Segurança da Informação e Negócio (Suporte,
  Operações, outros times). Explique primeiro o comportamento e quem é afetado, depois a técnica.
  Concentre o detalhe técnico em `Escopo`, `Mudanças implementadas`, `Rollback` e `Dependências`.

## Regras de escrita

- Português claro e direto, parágrafos curtos, listas simples, sem listas aninhadas.
- Sem emojis, sem linguagem decorativa.
- Tabelas **só** para mudanças de campos, entidades, contratos ou tipagens (por exemplo, a tabela
  nova no banco). Nunca em risco, processo, validação ou rollback.
- Vocabulário fixo: `Mudanças implementadas`, `Impacto esperado`, `Riscos e mitigação`,
  `Processo de implantação`, `time responsável`.
- Em `Riscos e mitigação`, a mitigação vem logo depois do risco, no mesmo item.

## Headings — baixo impacto

1. `# GMUD - <título> (<TICKET>)`
2. `## Contexto e objetivo`
3. `## Escopo`
4. `## Mudanças implementadas`
5. `## Impacto esperado`
6. `## Riscos e mitigação`
7. `## Plano de rollback` (com tempo estimado)
8. `## Validação`
9. `## Dependências`
10. `## Critérios de aceite`

## Headings — alto impacto

1. `# GMUD - <título> (<TICKET>)`
2. `## Contexto e objetivo`
3. `## Escopo`
4. `## Mudanças implementadas`
5. `## Impacto esperado`
6. `## Riscos e mitigação`
7. `## Processo de implantação` (passo a passo, com time responsável por etapa)
8. `## Validações` (resultado esperado explícito em cada uma)
9. `## Rollback` (procedimento, time responsável, tempo estimado)
10. `## Dependências`

Sem `Critérios de aceite` no alto impacto.

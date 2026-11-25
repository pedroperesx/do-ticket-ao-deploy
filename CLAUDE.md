@AGENTS.md

## Específico do Claude Code

- Para rodar o pipeline completo de um ticket, invoque os agentes em sequência — cada um só começa
  quando o artefato do anterior existir:
  `solution-design` → `action-plan` → `executor` → `gmud` → `code-reviewer`.
  Depois gere o relatório de tempo com `node scripts/timing-report.mjs <TICKET>`.
- `.claude/settings.json` libera os comandos de verificação e nega `git push`, merge e tags: a
  publicação é decisão do dev (regra 4 do `AGENTS.md`).

#!/usr/bin/env node
// Gera docs/tickets/<TICKET>/timing.md a partir do timing.csv gravado pelos agentes.
//   node scripts/timing-report.mjs TKT-1024
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ticket = process.argv[2];
if (!ticket) throw new Error('uso: node scripts/timing-report.mjs <TICKET>');
const dir = join(import.meta.dirname, '..', 'docs', 'tickets', ticket);
const rows = readFileSync(join(dir, 'timing.csv'), 'utf8').trim().split('\n').slice(1)
  .map((line) => { const [stage, event, epoch, iso] = line.split(','); return { stage, event, epoch: Number(epoch), iso }; });

const LABELS = {
  'solution-design': 'Design da solução',
  'action-plan': 'Plano de ação',
  'execution': 'Execução',
  'gmud': 'GMUD',
  'code-review': 'Revisão de código',
};
const order = [];
const stages = new Map();
for (const row of rows) {
  if (!stages.has(row.stage)) { stages.set(row.stage, {}); order.push(row.stage); }
  stages.get(row.stage)[row.event] = row; // a última marcação de cada evento vale
}
const fmt = (s) => `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`;
let total = 0;
const lines = order.map((stage) => {
  const { start, end } = stages.get(stage);
  if (!start || !end) return `| ${LABELS[stage] ?? stage} | ${start?.iso ?? '—'} | ${end?.iso ?? '—'} | incompleta |`;
  const seconds = end.epoch - start.epoch;
  total += seconds;
  return `| ${LABELS[stage] ?? stage} | ${start.iso.slice(11, 19)} | ${end.iso.slice(11, 19)} | ${fmt(seconds)} |`;
});
const first = Math.min(...rows.map((r) => r.epoch));
const last = Math.max(...rows.map((r) => r.epoch));
const md = `# ${ticket} — tempo por etapa

Medido pelos próprios agentes com \`scripts/stage.sh\` (relógio da máquina, ${rows[0].iso.slice(0, 10)}).

| Etapa | Início | Fim | Duração |
|---|---|---|---|
${lines.join('\n')}
| **Soma das etapas** | | | **${fmt(total)}** |
| **Do início do design ao fim da revisão** | | | **${fmt(last - first)}** |

A diferença entre as duas últimas linhas é o tempo entre etapas (passagem de bastão).
A revisão final e o "ok" para publicar são do dev e não entram nesta conta.
`;
writeFileSync(join(dir, 'timing.md'), md);
console.log(md);

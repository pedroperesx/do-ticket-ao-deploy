#!/usr/bin/env bash
# Cronômetro das etapas do pipeline. Cada agente chama no início e no fim da sua etapa.
#   scripts/stage.sh start TKT-1024 solution-design
#   scripts/stage.sh end   TKT-1024 solution-design
set -euo pipefail
event="${1:?start|end}"; ticket="${2:?TICKET}"; stage="${3:?etapa}"
case "$event" in start|end) ;; *) echo "evento inválido: $event" >&2; exit 2 ;; esac
dir="$(cd "$(dirname "$0")/.." && pwd)/docs/tickets/$ticket"
mkdir -p "$dir"
file="$dir/timing.csv"
[ -f "$file" ] || echo "stage,event,epoch,iso" > "$file"
echo "$stage,$event,$(date +%s),$(date -Iseconds)" >> "$file"

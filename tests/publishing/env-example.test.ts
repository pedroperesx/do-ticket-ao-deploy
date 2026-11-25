import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = process.cwd()
const IGNORED = new Set(['NODE_ENV', 'NEXT_RUNTIME', 'NEXT_PHASE'])

function listTsFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry)
    if (statSync(full).isDirectory()) return listTsFiles(full)
    return /\.tsx?$/.test(entry) ? [full] : []
  })
}

function parseEnvExample(): Map<string, string> {
  const entries = new Map<string, string>()
  for (const line of readFileSync(path.join(ROOT, '.env.example'), 'utf8').split('\n')) {
    const match = /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(line.trim())
    if (match?.[1]) entries.set(match[1], match[2] ?? '')
  }
  return entries
}

describe('.env.example', () => {
  it('toda variável lida via process.env em src/ e scripts/ aparece no .env.example', () => {
    const used = new Set<string>()
    const files = [...listTsFiles(path.join(ROOT, 'src')), ...listTsFiles(path.join(ROOT, 'scripts'))]
    for (const file of files) {
      const source = readFileSync(file, 'utf8')
      // `process.env.X` e leituras do objeto de ambiente injetado (`env.X`, `source.X`).
      for (const match of source.matchAll(/\b(?:process\.env|env|source)\.([A-Z][A-Z0-9_]+)/g)) {
        if (match[1] && !IGNORED.has(match[1])) used.add(match[1])
      }
    }
    expect(used.size).toBeGreaterThan(0)
    const documented = parseEnvExample()
    expect([...used].filter((name) => !documented.has(name))).toEqual([])
  })

  it('.env.example não contém valor para AUTH_SECRET, DATABASE_URL nem ADMIN_PASSWORD', () => {
    const documented = parseEnvExample()
    for (const name of ['AUTH_SECRET', 'DATABASE_URL', 'ADMIN_PASSWORD']) {
      expect(documented.get(name)).toBe('')
    }
  })
})

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (file: string) => readFileSync(path.join(process.cwd(), file), 'utf8')

const ci = read('.github/workflows/ci.yml')
const publish = read('.github/workflows/publish.yml')
const dockerfile = read('Dockerfile')

describe('publicação', () => {
  it('ci.yml roda em pull_request com yarn install --frozen-lockfile e yarn verify', () => {
    expect(ci).toMatch(/^on:\s*\n\s+pull_request:/m)
    expect(ci).not.toMatch(/^\s+push:/m)
    expect(ci).toContain('run: yarn install --frozen-lockfile')
    expect(ci).toContain('run: yarn verify')
    expect(ci).toMatch(/permissions:\s*\n\s+contents: read/)
  })

  it('publish.yml roda em push na main, depende do verify e publica em ghcr.io com tag do SHA e latest usando GITHUB_TOKEN', () => {
    expect(publish).toMatch(/^on:\s*\n\s+push:\s*\n\s+branches: \[main\]/m)
    expect(publish).toContain('run: yarn verify')
    expect(publish).toMatch(/image:[\s\S]*needs: verify/)
    expect(publish).toContain('registry: ghcr.io')
    expect(publish).toContain('images: ghcr.io/${{ github.repository }}')
    expect(publish).toContain('type=sha,format=long')
    expect(publish).toContain('type=raw,value=latest')
    expect(publish).toContain('password: ${{ secrets.GITHUB_TOKEN }}')
    expect(publish).toContain('push: true')
    expect(publish).toContain('packages: write')
  })

  it('publish.yml dá packages: write só ao job image, não ao verify (que executa dependências de terceiros)', () => {
    const [header = '', jobs = ''] = publish.split(/^jobs:$/m)
    const [verifyJob = '', imageJob = ''] = jobs.split(/^  image:$/m)
    expect(header).not.toContain('packages: write')
    expect(verifyJob).not.toContain('packages: write')
    expect(imageJob).toMatch(/permissions:\s*\n\s+contents: read\s*\n\s+packages: write/)
  })

  it('nenhum workflow tem workflow_dispatch nem segredo além de GITHUB_TOKEN', () => {
    for (const workflow of [ci, publish]) {
      expect(workflow).not.toContain('workflow_dispatch')
      const secrets = [...workflow.matchAll(/secrets\.([A-Za-z0-9_]+)/g)].map((match) => match[1])
      expect(secrets.every((name) => name === 'GITHUB_TOKEN')).toBe(true)
    }
  })

  it('Dockerfile usa node:22-bookworm-slim, saída standalone, copia drizzle/ e roda como USER node', () => {
    expect(dockerfile).toMatch(/^FROM node:22-bookworm-slim AS runner$/m)
    expect(dockerfile).toContain('.next/standalone')
    expect(dockerfile).toMatch(/COPY .*\/app\/drizzle \.\/drizzle/)
    expect(dockerfile).toMatch(/^USER node$/m)
    expect(dockerfile).toContain('yarn install --frozen-lockfile')
    expect(dockerfile).toContain('/api/health')
    expect(dockerfile).not.toMatch(/AUTH_SECRET|DATABASE_URL|ADMIN_PASSWORD/)
  })

  it('next.config.ts declara output standalone', () => {
    expect(read('next.config.ts')).toMatch(/output:\s*'standalone'/)
  })
})

import { describe, expect, it } from 'vitest'
import { GET } from '@/app/api/health/route'

describe('GET /api/health', () => {
  it("GET devolve 200 e corpo exatamente {status:'ok'}", async () => {
    const response = GET()
    expect(response.status).toBe(200)
    expect(await response.text()).toBe('{"status":"ok"}')
  })
})

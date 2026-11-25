import { describe, expect, it } from 'vitest'
import { cn } from '@/lib/utils'

describe('cn', () => {
  it('cn combina classes e resolve conflito do Tailwind', () => {
    expect(cn('p-2', 'p-4')).toBe('p-4')
  })
})

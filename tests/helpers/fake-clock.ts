import type { Clock } from '@/server/clock'

export type FakeClock = Clock & {
  set(date: Date | string): void
  advance(ms: number): void
}

export function createFakeClock(start: Date | string = '2026-01-15T12:00:00.000Z'): FakeClock {
  let current = new Date(start)
  return {
    now: () => new Date(current),
    set: (date) => {
      current = new Date(date)
    },
    advance: (ms) => {
      current = new Date(current.getTime() + ms)
    },
  }
}

export const MINUTE = 60_000
export const HOUR = 60 * MINUTE

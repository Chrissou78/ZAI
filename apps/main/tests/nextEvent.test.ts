import { describe, it, expect } from 'vitest'
import { nextEvent } from '@/lib/nextEvent'
import { toEvent } from '@/lib/shopApi'

describe('nextEvent', () => {
  it('takes the first upcoming event', () => {
    const a = toEvent({ id: 'a', title: 'A', date: '2027-01-10', location: 'Corvatsch', description: 'x' } as never)
    const b = toEvent({ id: 'b', title: 'B', date: '2027-02-10', location: 'Samnaun', description: 'y' } as never)
    expect(nextEvent([a, b])?.id).toBe('a')
  })
  it('is null without events', () => expect(nextEvent([])).toBeNull())
  it('gives the short date', () => {
    expect(toEvent({ id: 'a', title: 'A', date: '2026-10-21', description: '' } as never).short).toBe('21.10.2026')
  })
})

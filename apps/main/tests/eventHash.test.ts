import { describe, it, expect } from 'vitest'
import { eventIdFromHash, findUpcoming } from '@/lib/eventHash'

describe('eventIdFromHash', () => {
  it('reads the id after #event-', () => expect(eventIdFromHash('#event-abc123')).toBe('abc123'))
  it('decodes escaped ids', () => expect(eventIdFromHash('#event-a%20b')).toBe('a b'))
  it('is null for other or empty hashes', () => {
    expect(eventIdFromHash('')).toBeNull()
    expect(eventIdFromHash('#quiz')).toBeNull()
    expect(eventIdFromHash('#event-')).toBeNull()
  })
  it('is null for a malformed escape', () => expect(eventIdFromHash('#event-%E0%A4%A')).toBeNull())
})

describe('findUpcoming', () => {
  const list = [{ id: 'a' }, { id: 'b' }]
  it('finds a listed id', () => expect(findUpcoming(list, '#event-b')).toBe(list[1]))
  it('ignores unknown ids and other hashes', () => {
    expect(findUpcoming(list, '#event-zzz')).toBeNull()
    expect(findUpcoming(list, '#top')).toBeNull()
  })
})

import { describe, expect, it } from 'vitest'
import { filterSkiRequests } from '../src/sections/main/SkiRequestsPage'
import type { SkiRequest } from '../src/sections/main/shopApi'

const row = (id: string, handledAt: string | null): SkiRequest => ({
  id, name: id, email: `${id}@example.ch`, phone: '+41 79 000 00 00', productId: 'p', productName: 'zai Titan',
  productSlug: 'titan', createdAt: '2026-12-17T10:00:00Z', handledAt,
})

describe('ski requests filter', () => {
  const rows = [row('a', null), row('b', '2026-12-17T11:00:00Z'), row('c', null)]
  it('shows open, handled or all, keeping the order', () => {
    expect(filterSkiRequests(rows, 'open').map((r) => r.id)).toEqual(['a', 'c'])
    expect(filterSkiRequests(rows, 'handled').map((r) => r.id)).toEqual(['b'])
    expect(filterSkiRequests(rows, 'all').map((r) => r.id)).toEqual(['a', 'b', 'c'])
  })
})
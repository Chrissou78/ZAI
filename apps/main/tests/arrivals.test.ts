import { describe, expect, it } from 'vitest'
import { pickArrivals, ARRIVALS_MIN } from '@/lib/arrivals'

type P = { slug: string; soon?: boolean; arrivals?: 'auto' | 'always' | 'never'; addedAt?: string }
const p = (slug: string, over: Partial<P> = {}): P => ({ slug, arrivals: 'auto', addedAt: '2026-01-01T00:00:00Z', ...over })
const slugs = (l: P[]) => l.map((x) => x.slug)

describe('latest arrivals', () => {
  it('shows the 4 newest when nothing is set, keeping collection order on equal dates', () => {
    const list = [p('a'), p('b', { addedAt: '2026-03-01T00:00:00Z' }), p('c'), p('d'), p('e'), p('f', { addedAt: '2026-02-01T00:00:00Z' })]
    expect(ARRIVALS_MIN).toBe(4)
    expect(slugs(pickArrivals(list))).toEqual(['b', 'f', 'a', 'c'])
  })

  it('never shows a Never product, even the newest', () => {
    const list = [p('a', { arrivals: 'never', addedAt: '2026-12-01T00:00:00Z' }), p('b'), p('c'), p('d'), p('e')]
    expect(slugs(pickArrivals(list))).toEqual(['b', 'c', 'd', 'e'])
  })

  it('puts Always first in collection order and fills up to 4 with the newest Automatic', () => {
    const list = [p('a'), p('b', { arrivals: 'always' }), p('c', { addedAt: '2026-05-01T00:00:00Z' }), p('d', { arrivals: 'always' }), p('e')]
    expect(slugs(pickArrivals(list))).toEqual(['b', 'd', 'c', 'a'])
  })

  it('shows every Always product when there are more than 4', () => {
    const list = ['a', 'b', 'c', 'd', 'e', 'f'].map((s) => p(s, { arrivals: 'always' }))
    expect(slugs(pickArrivals([p('x', { addedAt: '2027-01-01T00:00:00Z' }), ...list]))).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
  })

  it('leaves out coming-soon products and copes with a missing setting or date', () => {
    const list = [p('a', { soon: true, arrivals: 'always' }), { slug: 'b' }, { slug: 'c' }]
    expect(slugs(pickArrivals(list))).toEqual(['b', 'c'])
  })
})
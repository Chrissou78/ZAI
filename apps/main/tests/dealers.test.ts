import { describe, it, expect } from 'vitest'
import { DEALERS, REGIONS, dealersBy, slug } from '@/lib/dealers'

describe('dealers', () => {
  it('has the 74 dealers of design v2', () => expect(DEALERS).toHaveLength(74))
  it('only uses known regions', () => {
    expect(REGIONS).toEqual(['Europe', 'North America', 'Asia'])
    for (const d of DEALERS) expect(REGIONS).toContain(d.r)
  })
  it('keeps website hosts bare (the page adds https://)', () => {
    for (const d of DEALERS) if (d.w) expect(d.w).not.toMatch(/^https?:/)
  })
  it('groups by region then country, in data order', () => {
    const g = dealersBy()
    expect(g.map((x) => x.region)).toEqual(REGIONS)
    expect(g[0].countries.reduce((n, c) => n + c.dealers.length, 0)).toBe(61)
  })
  it('makes anchor-safe slugs', () => expect(slug('North America')).toBe('north-america'))
})
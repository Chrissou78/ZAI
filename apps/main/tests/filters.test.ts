import { describe, it, expect } from 'vitest'
import { applyFilters, FILTERS } from '@/lib/filters'
import type { Product } from '@/lib/product'

const p = (slug: string, over: Partial<Product> = {}): Product =>
  ({ slug, name: slug, group: 'ski', family: '', price: 1000, tagline: '', img: '', surface: '', core: '', lead: '', body: [], source: '', variants: [], ...over }) as Product

const skis = [
  p('titan', { family: 'titan', cardTerrain: 'piste · carve', price: 2960 }),
  p('stone-slate', { family: 'stone', cardTerrain: 'all-mountain', price: 5900 }),
  p('summit', { family: 'summit', cardTerrain: 'off-piste · freeride', price: 1960, isNew: true }),
  p('disruptor-black', { family: 'disruptor', cardTerrain: 'all-mountain', price: 1950 }),
]

describe('applyFilters', () => {
  it('keeps everything with no choice', () => expect(applyFilters(skis, 'ski', {}, 'featured')).toHaveLength(4))
  it('ORs inside a group', () => {
    expect(applyFilters(skis, 'ski', { Surface: ['stone', 'titanal'] }, 'featured').map((x) => x.slug)).toEqual(['titan', 'stone-slate'])
  })
  it('ANDs across groups', () => {
    expect(applyFilters(skis, 'ski', { Terrain: ['all'], Collab: ['blossom'] }, 'featured').map((x) => x.slug)).toEqual(['disruptor-black'])
  })
  it('sorts by price', () => {
    expect(applyFilters(skis, 'ski', {}, 'price-asc').map((x) => x.price)).toEqual([1950, 1960, 2960, 5900])
    expect(applyFilters(skis, 'ski', {}, 'price-desc')[0].price).toBe(5900)
  })
  it('finds new products', () => expect(applyFilters(skis, 'ski', { Season: ['new'] }, 'featured').map((x) => x.slug)).toEqual(['summit']))
  it('types accessories by name and family, not by fixed ids', () => {
    const acc = [p('helmet-visor', { group: 'acc', family: 'head', name: 'KASK helmet visor' }),
      p('pole-carbon', { group: 'acc', family: 'tools', name: 'Carbon pole' }),
      p('carbon-teleskop-new', { group: 'acc', family: 'poles', name: 'Carbon Teleskop' }),
      p('goggles-new', { group: 'acc', family: 'head', name: 'KOO goggles' }),
      p('lip-balm', { group: 'acc', family: 'care', name: 'Lip balm' })]
    expect(applyFilters(acc, 'acc', { Type: ['helmet'] }, 'featured').map((x) => x.slug)).toEqual(['helmet-visor'])
    expect(applyFilters(acc, 'acc', { Type: ['poles'] }, 'featured').map((x) => x.slug)).toEqual(['pole-carbon', 'carbon-teleskop-new'])
    expect(applyFilters(acc, 'acc', { Type: ['other'] }, 'featured').map((x) => x.slug)).toEqual(['lip-balm'])
    expect(applyFilters(acc, 'acc', { Collab: ['koo'] }, 'featured').map((x) => x.slug)).toEqual(['goggles-new'])
  })
  it('has the v2 groups', () => {
    expect(FILTERS.ski.map((g) => g.k)).toEqual(['Terrain', 'Surface', 'Collab', 'Season'])
    expect(FILTERS.apparel.map((g) => g.k)).toEqual(['Layer', 'For', 'Collab', 'Season'])
    expect(FILTERS.acc.map((g) => g.k)).toEqual(['Type', 'Collab', 'Season'])
  })
})
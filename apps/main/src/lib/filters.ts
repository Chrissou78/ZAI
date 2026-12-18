import type { Product } from '@/lib/product'

export type FilterKind = 'ski' | 'apparel' | 'acc'
export type SortId = 'featured' | 'price-asc' | 'price-desc'
export interface FilterOpt { id: string; label: string; test: (p: Product) => boolean }
export interface FilterGroup { k: string; opts: FilterOpt[] }

const terrain = (p: Product) => (p.cardTerrain ?? '').toLowerCase()
const kicker = (p: Product) => p.cardKicker ?? p.tagline ?? ''
const fam = (p: Product, ...f: string[]) => f.includes(p.family)
const named = (p: Product, re: RegExp) => re.test(`${p.slug} ${p.name}`)
const isHelmet = (p: Product) => named(p, /helmet/i)
const isGoggles = (p: Product) => named(p, /goggle/i)
const isPole = (p: Product) => fam(p, 'tools', 'poles') || named(p, /\bpole/i)
const NEW: FilterGroup = { k: 'Season', opts: [{ id: 'new', label: 'New', test: (p) => !!p.isNew }] }

export const FILTERS: Record<FilterKind, FilterGroup[]> = {
  ski: [
    { k: 'Terrain', opts: [
      { id: 'piste', label: 'Piste', test: (p) => /piste|carve/.test(terrain(p)) && !/all-mountain|off-piste/.test(terrain(p)) },
      { id: 'all', label: 'All-mountain', test: (p) => /all-mountain/.test(terrain(p)) },
      { id: 'off', label: 'Off-piste', test: (p) => /off-piste/.test(terrain(p)) },
    ] },
    { k: 'Surface', opts: [
      { id: 'stone', label: 'Stone', test: (p) => fam(p, 'onza', 'stone') },
      { id: 'wood', label: 'Wood', test: (p) => fam(p, 'wood') },
      { id: 'titanal', label: 'Titanal', test: (p) => fam(p, 'blade', 'titan') },
      { id: 'rubber', label: 'Rubber', test: (p) => fam(p, 'summit', 'disruptor') },
    ] },
    { k: 'Collab', opts: [{ id: 'blossom', label: 'Blossom', test: (p) => fam(p, 'disruptor') }] },
    NEW,
  ],
  apparel: [
    { k: 'Layer', opts: [
      { id: 'outer', label: 'Outer', test: (p) => fam(p, 'outer') },
      { id: 'mid', label: 'Mid', test: (p) => fam(p, 'mid') },
      { id: 'base', label: 'Base', test: (p) => fam(p, 'base') },
      { id: 'casual', label: 'Casual', test: (p) => fam(p, 'casual') },
    ] },
    { k: 'For', opts: [
      { id: 'men', label: 'Men', test: (p) => /\bmen\b/i.test(`${p.cardTerrain ?? ''} ${p.slug}`) },
      { id: 'women', label: 'Women', test: (p) => /women|ladies/i.test(`${p.cardTerrain ?? ''} ${p.slug}`) },
    ] },
    { k: 'Collab', opts: [
      { id: 'loro', label: 'Loro Piana', test: (p) => /Loro Piana/.test(kicker(p)) },
      { id: 'zimmerli', label: 'Zimmerli', test: (p) => /Zimmerli/i.test(p.name) || p.slug.startsWith('zimmerli') },
    ] },
    NEW,
  ],
  acc: [
    { k: 'Type', opts: [
      { id: 'helmet', label: 'Helmet', test: isHelmet },
      { id: 'goggles', label: 'Goggles', test: isGoggles },
      { id: 'poles', label: 'Poles', test: isPole },
      { id: 'other', label: 'Other', test: (p) => !isHelmet(p) && !isGoggles(p) && !isPole(p) },
    ] },
    { k: 'Collab', opts: [
      { id: 'kask', label: 'KASK', test: (p) => /KASK/.test(p.name) },
      { id: 'koo', label: 'KOO', test: (p) => /KOO/.test(p.name) },
    ] },
    NEW,
  ],
}

export function applyFilters(items: Product[], kind: FilterKind, picked: Record<string, string[]>, sort: SortId): Product[] {
  const groups = FILTERS[kind]
  const out = items.filter((p) => groups.every((g) => {
    const ids = picked[g.k] ?? []
    return !ids.length || g.opts.some((o) => ids.includes(o.id) && o.test(p))
  }))
  if (sort === 'price-asc') return [...out].sort((a, b) => a.price - b.price)
  if (sort === 'price-desc') return [...out].sort((a, b) => b.price - a.price)
  return out
}

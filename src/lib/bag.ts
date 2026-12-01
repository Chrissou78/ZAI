import { getProduct as catalogGetProduct, type Product } from '@/lib/catalog'

export const MAX_QTY = 9
export const BAG_KEY = 'zai_bag_v1'

export interface BagLine {
  slug: string
  /** "172 cm" | "M · black" | "M" | "black" | "" */
  variant: string
  qty: number
}
export type Bag = BagLine[]
type Lookup = (slug: string) => Product | undefined

const clampQty = (q: number) => (Number.isFinite(q) ? Math.min(MAX_QTY, Math.max(1, Math.floor(q))) : 1)
const same = (l: BagLine, slug: string, variant: string) => l.slug === slug && l.variant === variant

export function addLine(bag: Bag, line: BagLine): Bag {
  const qty = clampQty(line.qty)
  if (bag.some((l) => same(l, line.slug, line.variant))) {
    return bag.map((l) => (same(l, line.slug, line.variant) ? { ...l, qty: clampQty(l.qty + qty) } : l))
  }
  return [...bag, { slug: line.slug, variant: line.variant, qty }]
}

/** Sets one line's quantity (capped at 9); a quantity below 1 removes the line. */
export function setQty(bag: Bag, slug: string, variant: string, qty: number): Bag {
  if (qty < 1) return removeLine(bag, slug, variant)
  return bag.map((l) => (same(l, slug, variant) ? { ...l, qty: clampQty(qty) } : l))
}

export function removeLine(bag: Bag, slug: string, variant: string): Bag {
  return bag.filter((l) => !same(l, slug, variant))
}

export function bagCount(bag: Bag): number {
  return bag.reduce((n, l) => n + l.qty, 0)
}

/** Subtotal in CHF; lines whose product is unknown are skipped. */
export function subtotal(bag: Bag, getProduct: Lookup = catalogGetProduct): number {
  return bag.reduce((sum, l) => sum + (getProduct(l.slug)?.price ?? 0) * l.qty, 0)
}

export function formatChf(n: number): string {
  return `CHF ${n.toLocaleString('de-CH')}`
}

/**
 * Ski with a table: one of its lengths as "<l> cm". Ski without a table: "".
 * Soft goods: a size when sizes exist, a colour when colours exist, joined "M · black".
 */
export function validVariant(product: Product, variant: string): boolean {
  if (product.group === 'ski') {
    if (!product.table?.length) return variant === ''
    return product.table.some((r) => variant === `${r.l} cm`)
  }
  const sizes = product.sizes ?? []
  const colours = product.colours ?? []
  if (!sizes.length && !colours.length) return variant === ''
  const parts = variant.split(' · ')
  const expected = (sizes.length ? 1 : 0) + (colours.length ? 1 : 0)
  if (parts.length !== expected) return false
  let i = 0
  if (sizes.length && !sizes.includes(parts[i++])) return false
  if (colours.length && !colours.includes(parts[i++])) return false
  return true
}

/** Builds the variant string a product page passes to add(). Parts the product lacks are ignored. */
export function makeVariant(product: Product, choice: { length?: number; size?: string; colour?: string }): string {
  if (product.group === 'ski') return choice.length && product.table?.length ? `${choice.length} cm` : ''
  return [product.sizes?.length ? choice.size : undefined, product.colours?.length ? choice.colour : undefined]
    .filter((x): x is string => !!x)
    .join(' · ')
}

/** Parses stored JSON; drops malformed lines, unknown slugs and invalid variants; merges duplicates. */
export function loadBag(json: string | null, getProduct: Lookup = catalogGetProduct): Bag {
  if (!json) return []
  let data: unknown
  try { data = JSON.parse(json) } catch { return [] }
  if (!Array.isArray(data)) return []
  let bag: Bag = []
  for (const raw of data) {
    if (!raw || typeof raw !== 'object') continue
    const { slug, variant, qty } = raw as Record<string, unknown>
    if (typeof slug !== 'string' || typeof variant !== 'string') continue
    if (typeof qty !== 'number' || !Number.isFinite(qty) || qty < 1) continue
    const product = getProduct(slug)
    if (!product || !validVariant(product, variant)) continue
    bag = addLine(bag, { slug, variant, qty })
  }
  return bag
}

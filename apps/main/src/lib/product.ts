import type { ArrivalsSetting } from './arrivals'
/*
 * Shapes the pages use for catalogue products, and the variant choice logic of
 * the product page. Client-safe: no data here — the catalogue comes from the
 * shop API through src/lib/catalog.ts (server only).
 */

export type Group = 'ski' | 'apparel' | 'acc'

/** One orderable item (SKU): a ski length, a size × colour, or the single item. */
export interface Variant {
  id: string
  sku: string
  /** Shown to buyers: "165 cm", "M · black", "—" for a product without choices. */
  label: string
  lengthCm: number | null
  size: string | null
  colour: string | null
  price: number // CHF
  inStock: boolean
  /** In stock, but only a few left. */
  low: boolean
}

export interface Product {
  slug: string
  name: string
  group: Group
  family: string
  price: number // CHF, the product's base price
  tagline: string
  img: string
  /** Further image URLs after `img` (empty while the API has one image per product). */
  gallery: string[]
  surface: string
  core: string
  lead: string
  body: string[]
  // ski only
  table?: { l: number; w: [number, number, number]; r: [string, string, string]; g: number }[]
  extra?: { k: string; v: string }[]
  binding?: string
  note?: string
  // soft goods
  specs?: { k: string; v: string }[]
  strip?: string[] | null
  /** Sizes and colours offered, in variant order (derived from the variants). */
  sizes?: string[]
  colours?: string[]
  pack?: string
  soon?: boolean
  isNew?: boolean
  // shop-card extras
  cardName?: string
  cardImg?: string
  cardKicker?: string
  cardTerrain?: string
  cardTone?: string
  /** Home page "Latest arrivals" setting; absent = Automatic. */
  arrivals?: ArrivalsSetting
  /** When the product was added (ISO); orders the Automatic arrivals. */
  addedAt?: string
  /** Source label of the data ("zai collection 2025/26"); empty = no label. */
  source: string
  variants: Variant[]
}

/** The product's images, main image first, without blanks or repeats. */
export function galleryImages(p: Pick<Product, 'img' | 'gallery'>): string[] {
  return [...new Set([p.img, ...(p.gallery ?? [])].filter(Boolean))]
}

export interface Choice {
  length?: number | null
  size?: string
  colour?: string
}

type Dim = 'length' | 'size' | 'colour'

const valueOf = (v: Variant, d: Dim) => (d === 'length' ? v.lengthCm : d === 'size' ? v.size : v.colour)
const chosen = (c: Choice, d: Dim) => (d === 'length' ? c.length ?? null : (d === 'size' ? c.size : c.colour) || null)

/** The dimensions a product's variants differ in (none for a single item). */
export function variantDims(p: Product): Dim[] {
  return (['length', 'size', 'colour'] as Dim[]).filter((d) => p.variants.some((v) => valueOf(v, d) != null))
}

/** The ski lengths on sale, in variant order. */
export function variantLengths(p: Product): number[] {
  return [...new Set(p.variants.map((v) => v.lengthCm).filter((l): l is number => l != null))]
}

/** The variant the choice points at, or undefined while the choice is incomplete. */
export function findVariant(p: Product, c: Choice): Variant | undefined {
  const dims = variantDims(p)
  if (!dims.length) return p.variants.length === 1 ? p.variants[0] : undefined
  if (dims.some((d) => chosen(c, d) == null)) return undefined
  return p.variants.find((v) => dims.every((d) => valueOf(v, d) === chosen(c, d)))
}

/** The variant that may go into the bag for this choice: complete and in stock. */
export function addableVariant(p: Product, c: Choice): Variant | undefined {
  const v = findVariant(p, c)
  return v && v.inStock ? v : undefined
}

/**
 * Whether a pill (one value of one dimension) is sold out: no in-stock variant
 * has that value at all. Judged on its own, not against the other dimension's
 * current choice, so every in-stock combination stays reachable (see choose).
 */
export function pillSoldOut(p: Product, dim: Dim, value: string | number): boolean {
  return !p.variants.some((v) => v.inStock && valueOf(v, dim) === value)
}

const EMPTY: Record<Dim, null | ''> = { length: null, size: '', colour: '' }

/**
 * The choice after picking `value` for `dim`. When the other dimensions' current
 * values have no in-stock variant together with it (sold out, or a combination
 * that does not exist), those other values are cleared, so the buyer picks them
 * again from what is available — never locked out of an in-stock combination.
 */
export function choose(p: Product, c: Choice, dim: Dim, value: string | number): Choice {
  const next: Choice = { ...c, [dim]: value }
  const others = variantDims(p).filter((d) => d !== dim)
  const fits = p.variants.some((v) =>
    v.inStock && valueOf(v, dim) === value && others.every((d) => chosen(next, d) == null || valueOf(v, d) === chosen(next, d)))
  if (fits) return next
  return others.reduce<Choice>((acc, d) => ({ ...acc, [d]: EMPTY[d] }), next)
}

/** Every variant is sold out (or there are none). */
export function soldOut(p: Product): boolean {
  return !p.variants.some((v) => v.inStock)
}

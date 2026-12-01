/*
 * The bag, kept in localStorage. Lines are keyed by variant id and carry a
 * display snapshot taken when they were added; the drawer and /bag refresh the
 * current price and availability through /api/bag/lines (the checkout of phase 3
 * re-prices on the server). Client-safe: no catalogue import.
 */

export const MAX_QTY = 9
export const MAX_LINES = 50
export const BAG_KEY = 'zai_bag_v1'

export interface Snapshot {
  name: string
  /** "165 cm", "M · black", "—" for an item without choices. */
  label: string
  img: string
  price: number // CHF
}

export interface BagLine {
  variantId: string
  slug: string
  qty: number
  snapshot: Snapshot
}
export type Bag = BagLine[]

/** Current details of a variant, as /api/bag/lines returns them. */
export interface LineInfo {
  slug: string
  name: string
  label: string
  img: string
  price: number
  inStock: boolean
  low: boolean
}
/** Refreshed lines by variant id: null = no longer on sale; absent = not checked yet. */
export type Fresh = Record<string, LineInfo | null>

export const ID_RE = /^[A-Za-z0-9-]{1,64}$/
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/

const clampQty = (q: number) => (Number.isFinite(q) ? Math.min(MAX_QTY, Math.max(1, Math.floor(q))) : 1)

/** One unit of a variant as a bag line, with the display snapshot taken now. */
export function lineFor(
  p: { slug: string; name: string; img: string },
  v: { id: string; label: string; price: number },
): BagLine {
  return { variantId: v.id, slug: p.slug, qty: 1, snapshot: { name: p.name, label: v.label, img: p.img, price: v.price } }
}

export function addLine(bag: Bag, line: BagLine): Bag {
  const qty = clampQty(line.qty)
  if (bag.some((l) => l.variantId === line.variantId)) {
    return bag.map((l) => (l.variantId === line.variantId
      ? { variantId: l.variantId, slug: line.slug, qty: clampQty(l.qty + qty), snapshot: line.snapshot }
      : l))
  }
  if (bag.length >= MAX_LINES) return bag
  return [...bag, { variantId: line.variantId, slug: line.slug, qty, snapshot: line.snapshot }]
}

/** Sets one line's quantity (capped at 9); a quantity below 1 removes the line. */
export function setQty(bag: Bag, variantId: string, qty: number): Bag {
  if (qty < 1) return removeLine(bag, variantId)
  return bag.map((l) => (l.variantId === variantId ? { ...l, qty: clampQty(qty) } : l))
}

export function removeLine(bag: Bag, variantId: string): Bag {
  return bag.filter((l) => l.variantId !== variantId)
}

export function bagCount(bag: Bag): number {
  return bag.reduce((n, l) => n + l.qty, 0)
}

export function formatChf(n: number): string {
  return `CHF ${n.toLocaleString('de-CH')}`
}

/** The label shown next to a line: nothing for an item without choices. */
export function variantLabel(label: string): string {
  return label === '—' ? '' : label
}

export interface LineState {
  name: string
  label: string
  img: string
  /** Current price when the line has been checked, else the price when added. */
  price: number
  /** The price when added, when it differs from the current one. */
  was?: number
  changed: boolean
  unavailable: boolean
  low: boolean
}

/** What to show for a line, given the refreshed details (if any). */
export function lineState(l: BagLine, fresh: Fresh): LineState {
  const s = l.snapshot
  if (!(l.variantId in fresh)) return { ...s, changed: false, unavailable: false, low: false }
  const f = fresh[l.variantId]
  if (!f) return { ...s, changed: false, unavailable: true, low: false }
  const changed = f.price !== s.price
  return {
    name: f.name, label: f.label, img: f.img, price: f.price,
    ...(changed ? { was: s.price } : {}),
    changed, unavailable: !f.inStock, low: f.low,
  }
}

/** Subtotal in CHF: refreshed prices where known, lines no longer available left out. */
export function subtotal(bag: Bag, fresh: Fresh = {}): number {
  return bag.reduce((sum, l) => {
    const st = lineState(l, fresh)
    return st.unavailable ? sum : sum + st.price * l.qty
  }, 0)
}

const isStr = (v: unknown, max = 500): v is string => typeof v === 'string' && v.length <= max

function readSnapshot(raw: unknown): Snapshot | null {
  if (!raw || typeof raw !== 'object') return null
  const { name, label, img, price } = raw as Record<string, unknown>
  if (!isStr(name) || !isStr(label) || !isStr(img, 2000)) return null
  if (typeof price !== 'number' || !Number.isFinite(price) || price < 0) return null
  return { name, label, img, price }
}

/**
 * Parses stored JSON; drops malformed lines and phase-1 lines ({ slug, variant },
 * which had no variant id), merges duplicates.
 */
export function loadBag(json: string | null): Bag {
  if (!json) return []
  let data: unknown
  try { data = JSON.parse(json) } catch { return [] }
  if (!Array.isArray(data)) return []
  let bag: Bag = []
  for (const raw of data) {
    if (!raw || typeof raw !== 'object') continue
    const { variantId, slug, qty, snapshot } = raw as Record<string, unknown>
    if (typeof variantId !== 'string' || !ID_RE.test(variantId)) continue
    if (typeof slug !== 'string' || !SLUG_RE.test(slug)) continue
    if (typeof qty !== 'number' || !Number.isFinite(qty) || qty < 1) continue
    const snap = readSnapshot(snapshot)
    if (!snap) continue
    bag = addLine(bag, { variantId, slug, qty, snapshot: snap })
  }
  return bag
}

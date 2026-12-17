/** How a product takes part in the home page's "Latest arrivals" (set per product in the admin). */
export type ArrivalsSetting = 'auto' | 'always' | 'never'

/** The section fills up to this many cards with the newest Automatic products. */
export const ARRIVALS_MIN = 4

interface Pickable {
  soon?: boolean
  /** Absent (older API or the built-in catalogue) = Automatic. */
  arrivals?: ArrivalsSetting
  /** ISO creation time; absent = oldest. */
  addedAt?: string
}

/**
 * Every live product set to Always, in collection order (all of them, so more than 4 makes
 * more rows), then, while fewer than 4, the newest Automatic ones; equal dates keep the
 * collection order. Never and coming-soon products are left out.
 */
export function pickArrivals<T extends Pickable>(products: T[]): T[] {
  const live = products.filter((p) => !p.soon)
  const always = live.filter((p) => p.arrivals === 'always')
  if (always.length >= ARRIVALS_MIN) return always
  const time = (p: T) => {
    const t = Date.parse(p.addedAt ?? '')
    return Number.isFinite(t) ? t : 0
  }
  const auto = live
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => (p.arrivals ?? 'auto') === 'auto')
    .sort((a, b) => time(b.p) - time(a.p) || a.i - b.i)
    .map(({ p }) => p)
  return [...always, ...auto.slice(0, ARRIVALS_MIN - always.length)]
}

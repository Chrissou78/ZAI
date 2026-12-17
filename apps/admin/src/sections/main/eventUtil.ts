import type { AdminEvent, Attendee } from './eventsApi'

/** Where an event appears. 'hidden' = on neither site (an event kept back, or not ready). */
export type EventPlacement = 'club' | 'main' | 'both' | 'hidden'
export const EVENT_PLACEMENTS: EventPlacement[] = ['club', 'main', 'both', 'hidden']

export function eventPlacement(e: Pick<AdminEvent, 'show_in_club' | 'show_on_main'>): EventPlacement {
  if (e.show_in_club && e.show_on_main) return 'both'
  if (e.show_in_club) return 'club'
  if (e.show_on_main) return 'main'
  return 'hidden'
}

export function placementToFlags(p: EventPlacement): { show_in_club: boolean; show_on_main: boolean } {
  return { show_in_club: p === 'club' || p === 'both', show_on_main: p === 'main' || p === 'both' }
}

/** A typed amount in francs ("120", "120.50", "120,50"), or null when it is not one. */
export function parseChf(text: string): number | null {
  const s = text.trim().replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null
  const n = Number(s)
  return n <= 100000 ? n : null
}

export type PriceProblem = 'price' | 'discount' | null

/**
 * The price fields to save for Free or Paid. Free: price 0, no discount.
 * Paid: a price above 0 and, if given, a discount price above 0 and below it.
 */
export function priceFields(
  paid: boolean,
  price: string,
  discount: string,
): { ok: true; value: { price_chf: number; discount_price_chf: number | null } } | { ok: false; problem: Exclude<PriceProblem, null> } {
  if (!paid) return { ok: true, value: { price_chf: 0, discount_price_chf: null } }
  const p = parseChf(price)
  if (p === null || p <= 0) return { ok: false, problem: 'price' }
  if (!discount.trim()) return { ok: true, value: { price_chf: p, discount_price_chf: null } }
  const d = parseChf(discount)
  if (d === null || d <= 0 || d >= p) return { ok: false, problem: 'discount' }
  return { ok: true, value: { price_chf: p, discount_price_chf: d } }
}

/** "12 / 40" or just "12" when there is no limit. */
export const attendeeCount = (n: number, max: number) => (max > 0 ? `${n} / ${max}` : String(n))

const cell = (v: string) => (/[",\n\r;]/.test(v) || /^[=+\-@]/.test(v) ? `"${(/^[=+\-@]/.test(v) ? "'" : '') + v.replace(/"/g, '""')}"` : v)

/**
 * The attendee list as CSV (comma separated, quoted where needed). Cells that a
 * spreadsheet would run as a formula get a leading apostrophe.
 */
export function attendeesCsv(rows: Attendee[], headers: [string, string, string, string]): string {
  const lines = [headers.map(cell).join(',')]
  for (const r of rows) {
    lines.push([r.name, r.email, r.registeredAt ?? '', r.amountPaid.toFixed(2)].map(cell).join(','))
  }
  return lines.join('\r\n') + '\r\n'
}

/** A file name for the export: the title in plain letters, e.g. "attendees-ski-days-samnaun.csv". */
export function csvFileName(title: string): string {
  const slug = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return `attendees${slug ? `-${slug}` : ''}.csv`
}
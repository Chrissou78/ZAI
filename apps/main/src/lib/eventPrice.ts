import { formatChf } from '@/lib/bag'

const amount = (v: unknown) => {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? n : 0
}

/**
 * What a member pays for an event (only signed-in members can register, so a member
 * price applies to everyone registering), and the full price to strike through then.
 */
export function memberPrice(e: { priceChf?: number | null; discountPriceChf?: number | null }): { price: number; was: number | null } {
  const full = amount(e.priceChf)
  const member = amount(e.discountPriceChf)
  if (full > 0 && member > 0 && member < full) return { price: member, was: full }
  return { price: full, was: null }
}

export function priceLabel(price: number): string {
  return price > 0 ? formatChf(price) : 'Free'
}

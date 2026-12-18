import { lineState, type Bag, type Fresh } from '@/lib/bag'
import { postcodeOk, zoneFor } from '@/lib/shipping'

/* Checkout shapes and the contact rules, mirrored from the club API (api/_lib/shopOrders.js). Client-safe. */

export interface Contact {
  email: string
  firstName: string
  familyName: string
  street: string
  postcode: string
  city: string
  country: string
  phone: string
}

export const CONTACT_FIELDS: (keyof Contact)[] = ['email', 'firstName', 'familyName', 'street', 'postcode', 'city', 'country', 'phone']
const MAX: Record<keyof Contact, number> = { email: 254, firstName: 80, familyName: 80, street: 160, postcode: 10, city: 80, country: 2, phone: 40 }

export const EMPTY_CONTACT: Contact = { email: '', firstName: '', familyName: '', street: '', postcode: '', city: '', country: 'CH', phone: '' }

export function contactErrors(c: Contact): (keyof Contact)[] {
  const bad = new Set<keyof Contact>()
  for (const k of CONTACT_FIELDS) {
    const v = (c[k] ?? '').trim()
    if (k === 'postcode' ? v.length > MAX[k] : !v || v.length > MAX[k]) bad.add(k)
  }
  if (c.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim())) bad.add('email')
  if (!zoneFor(c.country)) bad.add('country')
  else if (!postcodeOk(c.country, c.postcode)) bad.add('postcode')
  return [...bad]
}

export function checkoutLines(bag: Bag, fresh: Fresh): { variantId: string; qty: number }[] {
  return bag.filter((l) => !lineState(l, fresh).unavailable).map((l) => ({ variantId: l.variantId, qty: l.qty }))
}

/**
 * Lines the club refused (409 unavailable: stock below the quantity), with the
 * quantity that was refused. The catalogue may still say "in stock" (just fewer
 * than asked), so these marks are kept apart from the refreshed details.
 */
export type ShortLines = Record<string, number>

export function markShort(bag: Bag, variantIds: string[]): ShortLines {
  const out: ShortLines = {}
  for (const l of bag) if (variantIds.includes(l.variantId)) out[l.variantId] = l.qty
  return out
}

/** A mark holds only while its line is still in the bag with the refused quantity. */
export function keepShort(bag: Bag, short: ShortLines): ShortLines {
  const out: ShortLines = {}
  for (const l of bag) if (short[l.variantId] === l.qty) out[l.variantId] = l.qty
  return out
}

export function isShort(line: { variantId: string; qty: number }, short: ShortLines): boolean {
  return short[line.variantId] === line.qty
}

/**
 * Paid orders whose bag was already emptied, so it happens once per order: right
 * after Stripe accepts the payment (PayStep), or on the order page after a bank
 * redirect. Revisiting an old order page then never empties a newer bag. Kept in
 * localStorage, like the bag itself, so another tab knows too.
 */
export const PAID_ORDER_KEY = 'zai_paid_order'
const PAID_ORDER_KEEP = 20

type KeyValue = Pick<Storage, 'getItem' | 'setItem'>

/** The browser's localStorage, or null where it is unavailable. */
export function paidOrderStore(): KeyValue | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

/**
 * Records that the bag is emptied for this paid order. True the first time for
 * that order (empty the bag), false afterwards. Without storage it answers true:
 * emptying once too often is better than keeping a paid bag.
 */
export function claimPaidOrder(store: KeyValue | null, orderId: string): boolean {
  if (!store) return true
  try {
    let ids: string[] = []
    try {
      const v: unknown = JSON.parse(store.getItem(PAID_ORDER_KEY) ?? '[]')
      if (Array.isArray(v)) ids = v.filter((x): x is string => typeof x === 'string')
    } catch {
      /* unreadable: start over */
    }
    if (ids.includes(orderId)) return false
    store.setItem(PAID_ORDER_KEY, JSON.stringify([...ids, orderId].slice(-PAID_ORDER_KEEP)))
    return true
  } catch {
    return true
  }
}

/** The order page for a started checkout. */
export function doneHref(s: Pick<CheckoutStart, 'orderId' | 'token'>): string {
  return `/checkout/done?order=${encodeURIComponent(s.orderId)}&t=${encodeURIComponent(s.token)}`
}

/**
 * Asks the shop to cancel an unpaid checkout and give its stock back. Answers the
 * order's status afterwards ('paid' when the buyer had in fact paid), or null when
 * the shop could not be asked (the hold then simply runs out).
 */
export async function releaseHold(s: Pick<CheckoutStart, 'orderId' | 'token'>): Promise<BuyerOrder['status'] | null> {
  try {
    const res = await fetch('/api/checkout/cancel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: s.orderId, token: s.token }),
      cache: 'no-store',
    })
    if (!res.ok) return null
    const body = (await res.json().catch(() => null)) as { success?: boolean; data?: { status?: unknown } } | null
    const st = body?.success ? body.data?.status : undefined
    return st === 'pending' || st === 'paid' || st === 'expired' || st === 'cancelled' ? st : null
  } catch {
    return null
  }
}

export interface CheckoutStart {
  orderId: string
  orderRef: string
  token: string
  subtotal: number
  shipping: number
  total: number
  clientSecret: string
  stripeAccount: string | null
}

export interface BuyerOrder {
  id: string
  orderRef: string
  status: 'pending' | 'paid' | 'expired' | 'cancelled'
  subtotal: number
  total: number
  shipping: number
  /** Orders from CHF 500 ship with a physical Experience Card. */
  includesCard: boolean
  lines: { productName: string; label: string; unitPrice: number; qty: number }[]
  contact: { firstName: string; familyName: string; street: string; postcode: string; city: string; country: string; email: string }
}
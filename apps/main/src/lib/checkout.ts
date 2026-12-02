import { lineState, type Bag, type Fresh } from '@/lib/bag'

/* Checkout shapes and the contact rules, mirrored from the club API (api/_lib/shopOrders.js). Client-safe. */

export interface Contact {
  email: string
  firstName: string
  familyName: string
  street: string
  postcode: string
  city: string
  phone: string
}

export const CONTACT_FIELDS: (keyof Contact)[] = ['email', 'firstName', 'familyName', 'street', 'postcode', 'city', 'phone']
const MAX: Record<keyof Contact, number> = { email: 254, firstName: 80, familyName: 80, street: 160, postcode: 4, city: 80, phone: 40 }

export const EMPTY_CONTACT: Contact = { email: '', firstName: '', familyName: '', street: '', postcode: '', city: '', phone: '' }

export function contactErrors(c: Contact): (keyof Contact)[] {
  const bad = new Set<keyof Contact>()
  for (const k of CONTACT_FIELDS) {
    const v = (c[k] ?? '').trim()
    if (!v || v.length > MAX[k]) bad.add(k)
  }
  if (c.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim())) bad.add('email')
  if (c.postcode.trim() && !/^\d{4}$/.test(c.postcode.trim())) bad.add('postcode')
  return [...bad]
}

export function checkoutLines(bag: Bag, fresh: Fresh): { variantId: string; qty: number }[] {
  return bag.filter((l) => !lineState(l, fresh).unavailable).map((l) => ({ variantId: l.variantId, qty: l.qty }))
}

export interface CheckoutStart {
  orderId: string
  orderRef: string
  token: string
  total: number
  clientSecret: string
  stripeAccount: string | null
}

export interface BuyerOrder {
  id: string
  orderRef: string
  status: 'pending' | 'paid' | 'expired' | 'cancelled'
  total: number
  shipping: number
  lines: { productName: string; label: string; unitPrice: number; qty: number }[]
  contact: { firstName: string; familyName: string; street: string; postcode: string; city: string; email: string }
}
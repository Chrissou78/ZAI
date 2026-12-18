'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { useBag } from '@/components/bag/BagProvider'
import { formatChf, variantLabel } from '@/lib/bag'
import { claimPaidOrder, paidOrderStore, type BuyerOrder } from '@/lib/checkout'
import { clubUrl } from '@/lib/club'
import { countryName } from '@/lib/shipping'

type View =
  | { kind: 'loading' }
  | { kind: 'paid'; order: BuyerOrder }
  | { kind: 'pending' }
  | { kind: 'waiting' }
  | { kind: 'expired' }
  | { kind: 'notfound' }
  | { kind: 'unreachable' }

const RETRIES = 5
const RETRY_MS = 2000

/** One confirm call, turned into what the page shows. */
async function confirm(orderId: string, token: string): Promise<View> {
  try {
    const res = await fetch('/api/checkout/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, token }),
      cache: 'no-store',
    })
    // Any 5xx (502 unreachable, 500 when Stripe has a blip) is worth another try.
    if (res.status >= 500) return { kind: 'unreachable' }
    if (!res.ok) return { kind: 'notfound' }
    const body = (await res.json().catch(() => null)) as { success?: boolean; data?: BuyerOrder } | null
    const o = body?.success ? body.data : undefined
    if (!o) return { kind: 'unreachable' }
    if (o.status === 'paid') return { kind: 'paid', order: o }
    if (o.status === 'pending') return { kind: 'pending' }
    return { kind: 'expired' }
  } catch {
    return { kind: 'unreachable' }
  }
}

export default function DoneView() {
  const params = useSearchParams()
  const orderId = params.get('order') ?? ''
  const token = params.get('t') ?? ''
  const { clear } = useBag()
  const [view, setView] = useState<View>({ kind: 'loading' })
  const [run, setRun] = useState(0)
  const cleared = useRef(false)
  const missing = !orderId || !token

  useEffect(() => {
    if (missing) return
    let live = true
    let timer: ReturnType<typeof setTimeout> | undefined
    const attempt = async (n: number) => {
      const v = await confirm(orderId, token)
      if (!live) return
      if (v.kind === 'pending' && n < RETRIES) {
        setView(v)
        timer = setTimeout(() => attempt(n + 1), RETRY_MS)
        return
      }
      setView(v.kind === 'pending' ? { kind: 'waiting' } : v)
    }
    attempt(0)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [orderId, token, missing, run])

  // The order is paid: the bag has done its job. Once per order (usually already
  // done by the payment step), so revisiting this page never empties a newer bag.
  useEffect(() => {
    if (view.kind === 'paid' && !cleared.current) {
      cleared.current = true
      if (claimPaidOrder(paidOrderStore(), view.order.id)) clear()
    }
  }, [view, clear])

  const again = () => {
    setView({ kind: 'loading' })
    setRun((r) => r + 1)
  }

  if (missing) return <NotFound />

  switch (view.kind) {
    case 'loading':
      return (
        <Status title="One moment." role="status">
          <p className="co-msg">Checking your order…</p>
        </Status>
      )
    case 'pending':
      return (
        <Status title="Almost there." role="status">
          <p className="co-msg">Your payment is being confirmed…</p>
        </Status>
      )
    case 'waiting':
      return (
        <Status title="Almost there." role="status">
          <p className="co-msg">We are still waiting for the bank. You will get an email as soon as it is confirmed.</p>
          <button type="button" className="btn" onClick={again}>Check again</button>
        </Status>
      )
    case 'expired':
      return (
        <Status title="Checkout expired." role="alert">
          <p className="co-msg">This checkout expired and nothing was charged.</p>
          <Link href="/bag" className="btn">Back to your bag</Link>
        </Status>
      )
    case 'notfound':
      return <NotFound />
    case 'unreachable':
      return (
        <Status title="Just a moment." role="alert">
          <p className="co-msg">We could not reach the shop just now.</p>
          <button type="button" className="btn" onClick={again}>Check again</button>
        </Status>
      )
    case 'paid':
      return <Paid order={view.order} />
  }
}

function Status({ title, role, children }: { title: string; role: 'status' | 'alert'; children: React.ReactNode }) {
  return (
    <div className="co-done">
      <h1 className="display co-done__title">{title}</h1>
      <div className="co-done__body" role={role}>{children}</div>
    </div>
  )
}

function NotFound() {
  return (
    <Status title="Order not found." role="alert">
      <p className="co-msg">We could not find this order.</p>
      <Link href="/collection" className="btn">Browse the collection</Link>
    </Status>
  )
}

function Paid({ order }: { order: BuyerOrder }) {
  const c = order.contact
  return (
    <div className="co-done">
      <p className="eyebrow">Order {order.orderRef}</p>
      <h1 className="display co-done__title">Thank you.</h1>
      <p className="co-msg">A confirmation is on its way to {c.email}.</p>

      <div className="co-done__grid">
        <section className="co-sum" aria-labelledby="co-done-lines">
          <h2 id="co-done-lines" className="eyebrow co-h2">Your order</h2>
          <ul className="co-lines">
            {order.lines.map((l, i) => {
              const label = variantLabel(l.label)
              return (
                <li key={i} className="co-line co-line--plain">
                  <div className="co-line__main">
                    <span className="co-line__name display">{l.productName}</span>
                    {label && <span className="co-line__variant mono">{label}</span>}
                    <span className="co-line__qty mono">{l.qty} × {formatChf(l.unitPrice)}</span>
                  </div>
                  <span className="co-line__price mono">{formatChf(l.unitPrice * l.qty)}</span>
                </li>
              )
            })}
          </ul>
          <dl className="co-totals">
            <div className="co-totals__row"><dt className="eyebrow">Subtotal</dt><dd className="mono">{formatChf(order.subtotal ?? order.total)}</dd></div>
            <div className="co-totals__row"><dt className="eyebrow">Delivery</dt><dd className="mono">{order.shipping ? formatChf(order.shipping) : 'Free'}</dd></div>
            <div className="co-totals__row co-totals__row--total"><dt className="eyebrow">Total</dt><dd className="display">{formatChf(order.total)}</dd></div>
          </dl>
        </section>

        <section className="co-addr" aria-labelledby="co-done-addr">
          <h2 id="co-done-addr" className="eyebrow co-h2">Delivery address</h2>
          <address>
            {c.firstName} {c.familyName}<br />
            {c.street}<br />
            {[c.postcode, c.city].filter(Boolean).join(' ')}<br />
            {countryName(c.country ?? 'CH')}
          </address>
          <Link href="/collection" className="btn btn--accent">Continue browsing</Link>
        </section>
      </div>

      <section className="co-club" aria-labelledby="co-done-club">
        <h2 id="co-done-club" className="eyebrow co-h2">zai Experience Club</h2>
        {order.includesCard && (
          <p className="co-msg">Your zai Experience Card is in the parcel. Activate it in the Experience Club when it arrives.</p>
        )}
        <p className="co-msg">Members&rsquo; deals, events and rewards.</p>
        <a href={clubUrl()} className="btn">Discover the Experience Club</a>
      </section>
    </div>
  )
}

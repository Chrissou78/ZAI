'use client'

import Link from 'next/link'
import { useState } from 'react'
import { formatChf, subtotal, type Bag } from '@/lib/bag'
import { getProduct } from '@/lib/catalog'
import { useBag } from './BagProvider'
import './bag.css'

const MAIL = 'info@zai.ch'

/** A mailto prefilled with the bag contents (phase-1 checkout). */
export function checkoutMailto(lines: Bag): string {
  const rows = lines.map((l) => {
    const p = getProduct(l.slug)
    return `${l.qty} x ${p?.name ?? l.slug}${l.variant ? ` (${l.variant})` : ''} - ${formatChf((p?.price ?? 0) * l.qty)}`
  })
  const body = ['Hello zai,', '', 'I would like to order:', '', ...rows, '', `Subtotal: ${formatChf(subtotal(lines))}`].join('\r\n')
  return `mailto:${MAIL}?subject=${encodeURIComponent('Order enquiry')}&body=${encodeURIComponent(body)}`
}

export function BagList({ onNavigate }: { onNavigate?: () => void }) {
  const { lines, setQty, remove } = useBag()
  return (
    <ul className="bag-lines">
      {lines.map((l) => {
        const p = getProduct(l.slug)
        if (!p) return null
        return (
          <li key={`${l.slug}|${l.variant}`} className="bag-line">
            <Link href={`/collection/${p.slug}`} className="bag-line__img" onClick={onNavigate} aria-label={p.name}>
              <img src={p.img} alt="" />
            </Link>
            <div className="bag-line__main">
              <Link href={`/collection/${p.slug}`} className="bag-line__name display" onClick={onNavigate}>
                {p.name}
              </Link>
              {l.variant && <div className="bag-line__variant mono">{l.variant}</div>}
              <div className="bag-line__ctl">
                <div className="bag-qty" role="group" aria-label={`Quantity of ${p.name}`}>
                  <button type="button" onClick={() => setQty(l.slug, l.variant, l.qty - 1)} aria-label="Decrease quantity">
                    −
                  </button>
                  <span className="mono" aria-live="polite">{l.qty}</span>
                  <button type="button" onClick={() => setQty(l.slug, l.variant, l.qty + 1)} disabled={l.qty >= 9} aria-label="Increase quantity">
                    +
                  </button>
                </div>
                <button type="button" className="bag-line__remove mono" onClick={() => remove(l.slug, l.variant)}>
                  Remove
                </button>
              </div>
            </div>
            <div className="bag-line__price mono">{formatChf(p.price * l.qty)}</div>
          </li>
        )
      })}
    </ul>
  )
}

export function BagEmpty({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="bag-empty">
      <p className="display bag-empty__t">Your bag is empty.</p>
      <Link href="/collection" className="btn" onClick={onNavigate}>
        Browse the collection
      </Link>
    </div>
  )
}

/** Subtotal row plus the Checkout button, which reveals the phase-1 note. */
export function BagCheckout({ children }: { children?: React.ReactNode }) {
  const { lines } = useBag()
  const [noted, setNoted] = useState(false)
  return (
    <div className="bag-sum">
      <div className="bag-sum__row">
        <span className="eyebrow">Subtotal</span>
        <span className="bag-sum__total display">{formatChf(subtotal(lines))}</span>
      </div>
      <div className="bag-sum__btns">
        {children}
        <button type="button" className="btn btn--accent" onClick={() => setNoted(true)} aria-expanded={noted}>
          Checkout
        </button>
      </div>
      {noted && (
        <p className="bag-sum__note" role="status">
          Card payment opens soon — for an order now, write to <a href={checkoutMailto(lines)}>{MAIL}</a>.
        </p>
      )}
    </div>
  )
}

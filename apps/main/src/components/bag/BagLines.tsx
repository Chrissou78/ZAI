'use client'

import Link from 'next/link'
import { useState } from 'react'
import { formatChf, lineState, subtotal, variantLabel, type Bag, type Fresh } from '@/lib/bag'
import { useBag } from './BagProvider'
import './bag.css'

const MAIL = 'info@zai.ch'

/** A mailto prefilled with the bag contents (phase-1 checkout); lines no longer available are left out. */
export function checkoutMailto(lines: Bag, fresh: Fresh): string {
  const rows = lines.flatMap((l) => {
    const st = lineState(l, fresh)
    if (st.unavailable) return []
    const label = variantLabel(st.label)
    return [`${l.qty} x ${st.name}${label ? ` (${label})` : ''} - ${formatChf(st.price * l.qty)}`]
  })
  const body = ['Hello zai,', '', 'I would like to order:', '', ...rows, '', `Subtotal: ${formatChf(subtotal(lines, fresh))}`].join('\r\n')
  return `mailto:${MAIL}?subject=${encodeURIComponent('Order enquiry')}&body=${encodeURIComponent(body)}`
}

export function BagList({ onNavigate }: { onNavigate?: () => void }) {
  const { lines, fresh, setQty, remove } = useBag()
  return (
    <ul className="bag-lines">
      {lines.map((l) => {
        const st = lineState(l, fresh)
        const label = variantLabel(st.label)
        const href = `/collection/${l.slug}`
        return (
          <li key={l.variantId} className={`bag-line${st.unavailable ? ' is-unavailable' : ''}`}>
            <Link href={href} className="bag-line__img" onClick={onNavigate} aria-label={st.name}>
              <img src={st.img} alt="" />
            </Link>
            <div className="bag-line__main">
              <Link href={href} className="bag-line__name display" onClick={onNavigate}>
                {st.name}
              </Link>
              {label && <div className="bag-line__variant mono">{label}</div>}
              {st.unavailable ? (
                <div className="bag-line__note mono" role="status">{fresh[l.variantId] === null ? 'No longer available' : 'Sold out'}</div>
              ) : st.changed && st.was !== undefined ? (
                <div className="bag-line__note mono" role="status">Price changed — was {formatChf(st.was)}</div>
              ) : st.low ? (
                <div className="bag-line__note mono">Only a few left</div>
              ) : null}
              <div className="bag-line__ctl">
                <div className="bag-qty" role="group" aria-label={`Quantity of ${st.name}`}>
                  <button type="button" onClick={() => setQty(l.variantId, l.qty - 1)} aria-label="Decrease quantity">
                    −
                  </button>
                  <span className="mono" aria-live="polite">{l.qty}</span>
                  <button type="button" onClick={() => setQty(l.variantId, l.qty + 1)} disabled={l.qty >= 9 || st.unavailable} aria-label="Increase quantity">
                    +
                  </button>
                </div>
                <button type="button" className="bag-line__remove mono" onClick={() => remove(l.variantId)}>
                  Remove
                </button>
              </div>
            </div>
            <div className="bag-line__price mono">{formatChf(st.price * l.qty)}</div>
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
  const { lines, fresh } = useBag()
  const [noted, setNoted] = useState(false)
  return (
    <div className="bag-sum">
      <div className="bag-sum__row">
        <span className="eyebrow">Subtotal</span>
        <span className="bag-sum__total display">{formatChf(subtotal(lines, fresh))}</span>
      </div>
      <div className="bag-sum__btns">
        {children}
        <button type="button" className="btn btn--accent" onClick={() => setNoted(true)} aria-expanded={noted}>
          Checkout
        </button>
      </div>
      {noted && (
        <p className="bag-sum__note" role="status">
          Card payment opens soon — for an order now, write to <a href={checkoutMailto(lines, fresh)}>{MAIL}</a>.
        </p>
      )}
    </div>
  )
}

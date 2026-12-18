'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { BagEmpty } from '@/components/bag/BagLines'
import { useBag, useRefreshLines } from '@/components/bag/BagProvider'
import { formatChf, lineState, subtotal, variantLabel, type Fresh } from '@/lib/bag'
import {
  checkoutLines, contactErrors, CONTACT_FIELDS, doneHref, EMPTY_CONTACT, isShort, keepShort, markShort, releaseHold,
  type CheckoutStart, type Contact, type ShortLines,
} from '@/lib/checkout'
import { countryOptions, postcodeRequired, SHIPPING_ZONES, shippingFor, zoneFor } from '@/lib/shipping'
import PayStep from './PayStep'

type Field = keyof Contact

const FIELD: Record<Field, {
  label: string
  error: string
  autoComplete: string
  type?: string
  inputMode?: 'numeric' | 'email' | 'tel'
  maxLength: number
}> = {
  email: { label: 'Email', error: 'Enter a valid email address.', autoComplete: 'email', type: 'email', inputMode: 'email', maxLength: 254 },
  firstName: { label: 'First name', error: 'Enter your first name.', autoComplete: 'given-name', maxLength: 80 },
  familyName: { label: 'Family name', error: 'Enter your family name.', autoComplete: 'family-name', maxLength: 80 },
  street: { label: 'Street and number', error: 'Enter your street and number.', autoComplete: 'street-address', maxLength: 160 },
  postcode: { label: 'Postcode', error: 'Enter a valid postcode for this country.', autoComplete: 'postal-code', maxLength: 10 },
  city: { label: 'City', error: 'Enter your city.', autoComplete: 'address-level2', maxLength: 80 },
  country: { label: 'Country', error: 'We cannot deliver to this country.', autoComplete: 'country', maxLength: 2 },
  phone: { label: 'Phone', error: 'Enter a phone number.', autoComplete: 'tel', type: 'tel', inputMode: 'tel', maxLength: 40 },
}

const GENERIC = 'Payment could not start. Nothing was charged — please try again.'
const SHORT = 'Some items sold out while you were choosing — they are marked below. Remove them or lower the quantity to continue.'
const TOO_MANY = 'Too many attempts. Please wait a few minutes and try again.'
const linesKey =(l: { variantId: string; qty: number }[]) => l.map((x) => `${x.variantId}:${x.qty}`).join(',')

export default function CheckoutView({ publishableKey }: { publishableKey: string }) {
  useRefreshLines(true)
  const { lines, fresh, ready, refresh, remove, setQty } = useBag()
  const router = useRouter()
  const [contact, setContact] = useState<Contact>(EMPTY_CONTACT)
  const [errs, setErrs] = useState<Field[]>([])
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // The started order, with the bag and line details it was made from (the summary stays as it was then).
  const [start, setStart] = useState<{ data: CheckoutStart; key: string; fresh: Fresh } | null>(null)
  // Lines the shop refused for the quantity asked (see markShort).
  const [short, setShort] = useState<ShortLines>({})
  // A payment is being confirmed (3-D Secure included): the order must not be cancelled now.
  const [payBusy, setPayBusy] = useState(false)
  // The started order is being cancelled (Edit details, or the bag changed).
  const [releasing, setReleasing] = useState(false)
  const releasingRef = useRef(false)
  const inputs = useRef<Partial<Record<Field, HTMLInputElement | HTMLSelectElement | null>>>({})
  const countries = useMemo(() => countryOptions(), [])
  const payRef = useRef<HTMLElement>(null)

  const sendLines = checkoutLines(lines, fresh)
  const key = linesKey(lines)

  // A mark goes when its line is removed or its quantity changes.
  useEffect(() => {
    setShort((s) => {
      const k = keepShort(lines, s)
      return Object.keys(k).length === Object.keys(s).length ? s : k
    })
  }, [key]) // key stands for the lines and their quantities

  /** Cancels the started order (its stock goes back at once), then runs `after`; a paid order goes to its page. */
  const release = useCallback(async (s: CheckoutStart, after: () => void) => {
    if (releasingRef.current) return
    releasingRef.current = true
    setReleasing(true)
    const status = await releaseHold(s) // null: the shop could not be asked; the hold runs out on its own
    releasingRef.current = false
    setReleasing(false)
    if (status === 'paid') {
      router.push(doneHref(s))
      return
    }
    setStart(null)
    after()
  }, [router])

  // Signed-in members: fill the fields the visitor has not typed in yet.
  useEffect(() => {
    let live = true
    fetch('/api/checkout/prefill', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((b: { contact?: Partial<Contact> | null } | null) => {
        const p = b?.contact
        if (!live || !p) return
        setContact((c) => {
          const next = { ...c }
          for (const k of CONTACT_FIELDS) {
            const v = p[k]
            if (!next[k] && typeof v === 'string' && v) next[k] = v
          }
          return next
        })
      })
      .catch(() => {})
    return () => { live = false }
  }, [])

  // The held order was made for these lines; when the bag changes, start again.
  // Never while a payment is being confirmed: if it succeeds the order page takes over.
  const stale = start !== null && start.key !== key
  useEffect(() => {
    if (stale && start && !payBusy) {
      release(start.data, () => setFormError('Your bag changed — please continue to payment again.'))
    }
  }, [stale, start, payBusy, release])

  // Take the keyboard to the payment step once it appears.
  useEffect(() => {
    if (start) payRef.current?.focus()
  }, [start])

  if (!ready) return null
  // Paid: the payment step emptied the bag and is opening the order page.
  if (!lines.length && payBusy) return <p className="co-msg" role="status">Payment received. Opening your order…</p>
  if (!lines.length) return <BagEmpty />

  const locked = start !== null
  const shown = start ? start.fresh : fresh
  const goods = start ? (start.data.subtotal ?? start.data.total) : subtotal(lines, fresh)
  const fee = start ? (start.data.shipping ?? 0) : shippingFor(contact.country, goods)
  const total = start ? start.data.total : goods + (fee ?? 0)
  const zone = zoneFor(contact.country)
  const numericPostcode = contact.country === 'CH' || contact.country === 'LI'

  function setField(k: Field, v: string) {
    setContact((c) => ({ ...c, [k]: v }))
    const stale: Field[] = k === 'country' ? ['country', 'postcode'] : [k]
    if (errs.some((x) => stale.includes(x))) setErrs((e) => e.filter((x) => !stale.includes(x)))
  }

  function markInvalid(fields: Field[]) {
    const ordered = CONTACT_FIELDS.filter((k) => fields.includes(k))
    setErrs(ordered)
    if (ordered.length) inputs.current[ordered[0]]?.focus()
  }

  async function onContinue(e: React.FormEvent) {
    e.preventDefault()
    if (busy || locked) return
    setFormError(null)
    const bad = contactErrors(contact)
    if (bad.length) {
      markInvalid(bad)
      return
    }
    setErrs([])
    if (lines.some((l) => isShort(l, short) && !lineState(l, fresh).unavailable)) {
      setFormError(SHORT)
      return
    }
    setBusy(true)
    const sent = key
    const sentFresh = fresh
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lines: sendLines, contact }),
        cache: 'no-store',
      })
      const body = (await res.json().catch(() => null)) as
        | { success?: boolean; data?: CheckoutStart; error?: string; fields?: string[]; variantIds?: string[] }
        | null
      if (res.ok && body?.success && body.data) {
        setShort({})
        setStart({ data: body.data, key: sent, fresh: sentFresh })
      } else if (body?.error === 'ski_not_sold') {
        // A ski from an older bag: skis are inquired about, not bought online.
        const ids = body.variantIds ?? []
        setShort(markShort(lines, ids))
        refresh(ids.length ? ids : lines.map((l) => l.variantId))
        setFormError('Skis are not sold online. Please remove the ski from your bag and send us a ski request instead.')
      } else if (res.status === 409 && body?.error === 'unavailable') {
        // Marked whatever the catalogue says: there may be some left, just fewer than asked.
        const ids = body.variantIds?.length ? body.variantIds : []
        setShort(markShort(lines, ids))
        refresh(ids.length ? ids : lines.map((l) => l.variantId))
        setFormError(SHORT)
      } else if (res.status === 429) {
        setFormError(TOO_MANY)
      } else if (res.status === 409 && body?.error === 'too_many_pending') {
        setFormError('You have unfinished checkouts. Please wait 30 minutes or complete one of them.')
      } else if (res.status === 400 && body?.error === 'invalid_contact' && body.fields?.length) {
        markInvalid(body.fields.filter((f): f is Field => (CONTACT_FIELDS as string[]).includes(f)))
      } else {
        setFormError(GENERIC)
      }
    } catch {
      setFormError(GENERIC)
    } finally {
      setBusy(false)
    }
  }

  function editDetails() {
    if (!start || payBusy) return
    release(start.data, () => {
      setFormError(null)
      inputs.current.email?.focus()
    })
  }

  return (
    <div className="co-grid">
      <div className="co-main">
        <form className="co-form" noValidate onSubmit={onContinue} aria-labelledby="co-details">
          <p id="co-details" className="eyebrow co-form__eyebrow">Delivery details</p>
          <div className="co-fields">
            {CONTACT_FIELDS.map((k) => {
              const f = FIELD[k]
              const bad = errs.includes(k)
              const id = `co-${k}`
              return (
                <div key={k} className={`co-field co-field--${k}`}>
                  <label htmlFor={id} className="co-field__label">{f.label}</label>
                  {k === 'country' ? (
                    <select
                      ref={(el) => { inputs.current[k] = el }}
                      id={id}
                      name={k}
                      className="co-field__input"
                      autoComplete={f.autoComplete}
                      value={contact[k]}
                      onChange={(e) => setField(k, e.target.value)}
                      disabled={locked}
                      aria-required="true"
                      aria-invalid={bad || undefined}
                      aria-describedby={bad ? `${id}-err` : undefined}
                    >
                      {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                    </select>
                  ) : (
                    <input
                      ref={(el) => { inputs.current[k] = el }}
                      id={id}
                      name={k}
                      className="co-field__input"
                      type={f.type ?? 'text'}
                      inputMode={k === 'postcode' ? (numericPostcode ? 'numeric' : undefined) : f.inputMode}
                      autoComplete={f.autoComplete}
                      maxLength={f.maxLength}
                      value={contact[k]}
                      onChange={(e) => setField(k, e.target.value)}
                      readOnly={locked}
                      aria-required={k === 'postcode' ? (postcodeRequired(contact.country) ? 'true' : undefined) : 'true'}
                      aria-invalid={bad || undefined}
                      aria-describedby={bad ? `${id}-err` : undefined}
                    />
                  )}
                  {bad && <p id={`${id}-err`} className="co-field__err">{f.error}</p>}
                </div>
              )
            })}
          </div>

          {formError && <p className="co-error" role="alert">{formError}</p>}

          {locked ? (
            <p className="co-form__edit">
              <button type="button" className="co-link mono" onClick={editDetails} disabled={payBusy || releasing} aria-busy={releasing || undefined}>
                {releasing ? 'One moment…' : 'Edit details'}
              </button>
            </p>
          ) : (
            <button type="submit" className="btn btn--accent co-form__btn" disabled={busy || !sendLines.length} aria-busy={busy || undefined}>
              {busy ? 'One moment…' : 'Continue to payment'}
            </button>
          )}
        </form>

        {start && (
          <section ref={payRef} className="co-paywrap" tabIndex={-1} aria-label="Payment">
            {releasing ? (
              <p className="co-msg" role="status">Releasing your items…</p>
            ) : publishableKey ? (
              <PayStep start={start.data} publishableKey={publishableKey} onBusy={setPayBusy} />
            ) : (
              <p className="co-error" role="alert">Card payment is not configured yet.</p>
            )}
          </section>
        )}
      </div>

      <aside className="co-sum" aria-labelledby="co-sum-title">
        <p id="co-sum-title" className="eyebrow">Your order</p>
        <ul className="co-lines">
          {lines.map((l) => {
            const st = lineState(l, shown)
            const label = variantLabel(st.label)
            const tooMany = !locked && !st.unavailable && isShort(l, short)
            return (
              <li key={l.variantId} className={`co-line${st.unavailable ? ' is-out' : ''}${tooMany ? ' is-short' : ''}`}>
                <div className="co-line__img"><img src={st.img} alt="" /></div>
                <div className="co-line__main">
                  <span className="co-line__name display">{st.name}</span>
                  {label && <span className="co-line__variant mono">{label}</span>}
                  <span className="co-line__qty mono">{l.qty} × {formatChf(st.price)}</span>
                  {st.unavailable && (
                    <span className="co-line__out mono">
                      Not included — no longer available
                      {!locked && (
                        <button type="button" className="co-link" onClick={() => remove(l.variantId)} aria-label={`Remove ${st.name}`}>Remove</button>
                      )}
                    </span>
                  )}
                  {tooMany && (
                    <span className="co-line__out mono">
                      Not available in this quantity
                      {l.qty > 1 && (
                        <button type="button" className="co-link" onClick={() => setQty(l.variantId, l.qty - 1)} aria-label={`Order one fewer ${st.name}`}>One fewer</button>
                      )}
                      <button type="button" className="co-link" onClick={() => remove(l.variantId)} aria-label={`Remove ${st.name}`}>Remove</button>
                    </span>
                  )}
                </div>
                <span className="co-line__price mono">{formatChf(st.price * l.qty)}</span>
              </li>
            )
          })}
        </ul>
        <dl className="co-totals">
          <div className="co-totals__row"><dt className="eyebrow">Subtotal</dt><dd className="mono">{formatChf(goods)}</dd></div>
          <div className="co-totals__row"><dt className="eyebrow">Delivery</dt><dd className="mono">{fee === null ? '—' : fee === 0 ? 'Free' : formatChf(fee)}</dd></div>
          <div className="co-totals__row co-totals__row--total"><dt className="eyebrow">Total</dt><dd className="display">{formatChf(total)}</dd></div>
        </dl>
        {zone && zone !== 'CH' && <p className="co-note mono">Import duties and taxes are paid by the recipient.</p>}
        {zone && fee ? <p className="co-note mono">Free delivery from {formatChf(SHIPPING_ZONES[zone].freeFrom)}.</p> : null}
      </aside>
    </div>
  )
}

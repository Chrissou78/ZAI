'use client'

import { useEffect, useRef, useState } from 'react'
import { BagEmpty } from '@/components/bag/BagLines'
import { useBag, useRefreshLines } from '@/components/bag/BagProvider'
import { formatChf, lineState, subtotal, variantLabel, type Fresh } from '@/lib/bag'
import { checkoutLines, contactErrors, CONTACT_FIELDS, EMPTY_CONTACT, type CheckoutStart, type Contact } from '@/lib/checkout'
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
  postcode: { label: 'Postcode', error: 'Enter a 4-digit Swiss postcode.', autoComplete: 'postal-code', inputMode: 'numeric', maxLength: 4 },
  city: { label: 'City', error: 'Enter your city.', autoComplete: 'address-level2', maxLength: 80 },
  phone: { label: 'Phone', error: 'Enter a phone number.', autoComplete: 'tel', type: 'tel', inputMode: 'tel', maxLength: 40 },
}

const GENERIC = 'Payment could not start. Nothing was charged — please try again.'
const linesKey = (l: { variantId: string; qty: number }[]) => l.map((x) => `${x.variantId}:${x.qty}`).join(',')

export default function CheckoutView({ publishableKey }: { publishableKey: string }) {
  useRefreshLines(true)
  const { lines, fresh, ready, refresh, remove } = useBag()
  const [contact, setContact] = useState<Contact>(EMPTY_CONTACT)
  const [errs, setErrs] = useState<Field[]>([])
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // The started order, with the bag and line details it was made from (the summary stays as it was then).
  const [start, setStart] = useState<{ data: CheckoutStart; key: string; fresh: Fresh } | null>(null)
  const inputs = useRef<Partial<Record<Field, HTMLInputElement | null>>>({})
  const payRef = useRef<HTMLElement>(null)

  const sendLines = checkoutLines(lines, fresh)
  const key = linesKey(lines)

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
  const stale = start !== null && start.key !== key
  useEffect(() => {
    if (stale) {
      setStart(null)
      setFormError('Your bag changed — please continue to payment again.')
    }
  }, [stale])

  // Take the keyboard to the payment step once it appears.
  useEffect(() => {
    if (start) payRef.current?.focus()
  }, [start])

  if (!ready) return null
  if (!lines.length) return <BagEmpty />

  const locked = start !== null
  const shown = start ? start.fresh : fresh
  const total = start ? start.data.total : subtotal(lines, fresh)

  function setField(k: Field, v: string) {
    setContact((c) => ({ ...c, [k]: v }))
    if (errs.includes(k)) setErrs((e) => e.filter((x) => x !== k))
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
        setStart({ data: body.data, key: sent, fresh: sentFresh })
      } else if (res.status === 409 && body?.error === 'unavailable') {
        refresh(body.variantIds?.length ? body.variantIds : lines.map((l) => l.variantId))
        setFormError('Some items sold out while you were choosing — they are marked below. Remove them to continue.')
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
    setStart(null)
    setFormError(null)
    inputs.current.email?.focus()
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
                  <input
                    ref={(el) => { inputs.current[k] = el }}
                    id={id}
                    name={k}
                    className="co-field__input"
                    type={f.type ?? 'text'}
                    inputMode={f.inputMode}
                    autoComplete={f.autoComplete}
                    maxLength={f.maxLength}
                    value={contact[k]}
                    onChange={(e) => setField(k, e.target.value)}
                    readOnly={locked}
                    aria-required="true"
                    aria-invalid={bad || undefined}
                    aria-describedby={bad ? `${id}-err` : undefined}
                  />
                  {bad && <p id={`${id}-err`} className="co-field__err">{f.error}</p>}
                </div>
              )
            })}
            <div className="co-field co-field--country">
              <span className="co-field__label">Country</span>
              <span className="co-field__fixed">Switzerland</span>
            </div>
          </div>

          {formError && <p className="co-error" role="alert">{formError}</p>}

          {locked ? (
            <p className="co-form__edit">
              <button type="button" className="co-link mono" onClick={editDetails}>Edit details</button>
            </p>
          ) : (
            <button type="submit" className="btn btn--accent co-form__btn" disabled={busy || !sendLines.length} aria-busy={busy || undefined}>
              {busy ? 'One moment…' : 'Continue to payment'}
            </button>
          )}
        </form>

        {start && (
          <section ref={payRef} className="co-paywrap" tabIndex={-1} aria-label="Payment">
            {publishableKey ? (
              <PayStep start={start.data} publishableKey={publishableKey} />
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
            return (
              <li key={l.variantId} className={`co-line${st.unavailable ? ' is-out' : ''}`}>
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
                </div>
                <span className="co-line__price mono">{formatChf(st.price * l.qty)}</span>
              </li>
            )
          })}
        </ul>
        <dl className="co-totals">
          <div className="co-totals__row"><dt className="eyebrow">Subtotal</dt><dd className="mono">{formatChf(total)}</dd></div>
          <div className="co-totals__row"><dt className="eyebrow">Delivery</dt><dd className="mono">Free</dd></div>
          <div className="co-totals__row co-totals__row--total"><dt className="eyebrow">Total</dt><dd className="display">{formatChf(total)}</dd></div>
        </dl>
      </aside>
    </div>
  )
}

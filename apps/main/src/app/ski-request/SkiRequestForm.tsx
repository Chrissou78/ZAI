'use client'

import Link from 'next/link'
import { useRef, useState, type FormEvent } from 'react'
import { SKI_FIELDS, skiRequestProblems, WHATSAPP_URL, type SkiField, type SkiRequestInput } from '@/lib/skiRequest'

export interface SkiOption {
  slug: string
  name: string
  img: string
}

const LABEL: Record<SkiField, string> = {
  name: 'Full name',
  email: 'Email address',
  phone: 'Phone number',
  ski: 'Ski',
}

const PROBLEM: Record<SkiField, string> = {
  name: 'Please enter your full name.',
  email: 'Please enter a valid email address.',
  phone: 'Please enter a phone number we can call.',
  ski: 'Please choose a ski.',
}

const AUTOCOMPLETE: Partial<Record<SkiField, string>> = { name: 'name', email: 'email', phone: 'tel' }

export default function SkiRequestForm({ skis, preset }: { skis: SkiOption[]; preset: string }) {
  const [v, setV] = useState<SkiRequestInput>({ name: '', email: '', phone: '', ski: preset })
  const [bad, setBad] = useState<SkiField[]>([])
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [formError, setFormError] = useState('')
  const company = useRef<HTMLInputElement>(null)
  const inputs = useRef<Partial<Record<SkiField, HTMLInputElement | HTMLSelectElement | null>>>({})
  const chosen = skis.find((s) => s.slug === v.ski)

  const set = (k: SkiField, value: string) => {
    setV((p) => ({ ...p, [k]: value }))
    setBad((b) => b.filter((f) => f !== k))
  }

  const markBad = (fields: SkiField[]) => {
    setBad(fields)
    if (fields[0]) inputs.current[fields[0]]?.focus()
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setFormError('')
    const problems = skiRequestProblems(v)
    if (problems.length) return markBad(problems)
    setBusy(true)
    try {
      const res = await fetch('/api/ski-request', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...v, company: company.current?.value ?? '' }),
        cache: 'no-store',
      })
      const body = (await res.json().catch(() => null)) as { success?: boolean; fields?: string[] } | null
      if (res.ok && body?.success) {
        setSent(true)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } else if (res.status === 400 && body?.fields?.length) {
        markBad(body.fields.filter((f): f is SkiField => (SKI_FIELDS as string[]).includes(f)))
      } else if (res.status === 429) {
        setFormError('Too many requests from this connection. Please try again in a few minutes, or give us a call.')
      } else {
        setFormError('Your request could not be sent just now. Please try again, or give us a call.')
      }
    } catch {
      setFormError('Your request could not be sent just now. Please try again, or give us a call.')
    } finally {
      setBusy(false)
    }
  }

  const photo = (
    <div className="ski-req__photo" aria-hidden={!chosen}>
      {chosen?.img
        ? <img src={chosen.img} alt={chosen.name} />
        : <span className="mono ski-req__photo-empty">choose a ski</span>}
    </div>
  )

  if (sent) {
    return (
      <div className="co-grid ski-req">
        <div className="co-main ski-req__done" role="status">
          <h2 className="display ski-req__done-title">Thank you! Your submission has been received!</h2>
          {chosen && <p className="ski-req__done-ski">{chosen.name}</p>}
          <div className="ski-req__actions">
            <Link className="btn btn--solid" href="/collection#ski">Back to the collection</Link>
            <Link className="btn" href="/dealers">Find a zai dealer →</Link>
          </div>
        </div>
        {photo}
      </div>
    )
  }

  return (
    <div className="co-grid ski-req">
      <form className="co-main co-form" onSubmit={submit} noValidate>
        <div className="co-fields">
          {(['name', 'email', 'phone'] as const).map((k) => {
            const id = `ski-${k}`
            const isBad = bad.includes(k)
            return (
              <div key={k} className="co-field">
                <label className="co-field__label" htmlFor={id}>{LABEL[k]}</label>
                <input
                  ref={(el) => { inputs.current[k] = el }}
                  id={id}
                  name={k}
                  className="co-field__input"
                  type={k === 'email' ? 'email' : k === 'phone' ? 'tel' : 'text'}
                  autoComplete={AUTOCOMPLETE[k]}
                  value={v[k]}
                  onChange={(e) => set(k, e.target.value)}
                  aria-required="true"
                  aria-invalid={isBad || undefined}
                  aria-describedby={isBad ? `${id}-err` : undefined}
                />
                {isBad && <p id={`${id}-err`} className="co-field__err">{PROBLEM[k]}</p>}
              </div>
            )
          })}
          <div className="co-field">
            <label className="co-field__label" htmlFor="ski-ski">{LABEL.ski}</label>
            <select
              ref={(el) => { inputs.current.ski = el }}
              id="ski-ski"
              name="ski"
              className="co-field__input"
              value={v.ski}
              onChange={(e) => set('ski', e.target.value)}
              aria-required="true"
              aria-invalid={bad.includes('ski') || undefined}
              aria-describedby={bad.includes('ski') ? 'ski-ski-err' : undefined}
            >
              <option value="">Select ski...</option>
              {skis.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
            </select>
            {bad.includes('ski') && <p id="ski-ski-err" className="co-field__err">{PROBLEM.ski}</p>}
          </div>
          {/* Left empty by people; bots fill it in. */}
          <div className="ski-req__hp" aria-hidden="true">
            <label htmlFor="ski-company">Company</label>
            <input ref={company} id="ski-company" name="company" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
          </div>
        </div>
        {formError && <p className="co-error" role="alert">{formError}</p>}
        <div className="ski-req__actions">
          <button type="submit" className="btn btn--solid co-form__btn" disabled={busy}>{busy ? 'Sending…' : 'Inquire ski'}</button>
          <a className="btn co-form__btn" href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">Give us a call</a>
        </div>
      </form>
      {photo}
    </div>
  )
}
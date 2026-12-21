'use client'

import { useEffect, useState } from 'react'
import { useAccount } from '@/components/account/AccountProvider'
import { clubUrl } from '@/lib/club'
import type { ZaiEvent } from '@/lib/content'
import { priceLabel } from '@/lib/eventPrice'
import { UNREACHABLE, call, eventStatusUrl, payUrl, registerUrl, type EventPayStart, type EventStatus } from '@/lib/eventRegistration'
import EventPay from './EventPay'

const clubEvents = `${clubUrl()}/events`

type Props = {
  e: ZaiEvent
  /** Signed out: close this window and open the sign-in panel (the window comes back afterwards). */
  onSignIn: () => void
  /** True while a payment is in flight: the window must not close then. */
  onBusy: (busy: boolean) => void
}

/** The event window's registration: sign in, register for free, or pay, as the club does. */
export default function RegisterBox({ e, onSignIn, onBusy }: Props) {
  const { state, signedOut } = useAccount()
  const [status, setStatus] = useState<EventStatus | null>(null)
  const [start, setStart] = useState<EventPayStart | null>(null)
  const [working, setWorking] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (state !== 'in') return
    let live = true
    setError(null)
    call<EventStatus>(eventStatusUrl(e.id)).then((r) => {
      if (!live) return
      if (r.ok) setStatus(r.data)
      else if (r.status === 401) signedOut()
      else setError(r.message)
    })
    return () => {
      live = false
    }
  }, [state, e.id, signedOut])

  const fail = (r: { status: number; message: string }) => {
    setWorking(false)
    if (r.status === 401) signedOut()
    setError(r.message)
  }

  async function register() {
    setWorking(true)
    setError(null)
    const r = await call<{ registered: boolean }>(registerUrl(e.id), 'POST')
    if (!r.ok) return fail(r)
    setWorking(false)
    setDone(true)
  }

  async function startPayment() {
    setWorking(true)
    setError(null)
    const r = await call<EventPayStart>(payUrl(e.id), 'POST')
    if (!r.ok) return fail(r)
    setWorking(false)
    setStart(r.data)
  }

  const price = status?.price ?? e.price
  const registered = done || status?.registered === true

  let body: React.ReactNode
  if (state === 'unavailable') {
    body = <p className="ev-reg__note">{UNREACHABLE}</p>
  } else if (state === 'out') {
    body = (
      <button type="button" className="ev-modal__btn ev-reg__btn" onClick={onSignIn}>
        Sign in to register
      </button>
    )
  } else if (state === 'loading' || (!status && !error)) {
    body = (
      <button type="button" className="ev-modal__btn ev-reg__btn" disabled aria-busy="true">
        Register
      </button>
    )
  } else if (registered) {
    body = (
      <div className="ev-reg__ok" role="status">
        <p>You&apos;re registered.</p>
        <a href={clubEvents}>Manage your registration in the Experience Club</a>
      </div>
    )
  } else if (status?.full) {
    body = (
      <button type="button" className="ev-modal__btn ev-reg__btn" disabled>
        This event is full
      </button>
    )
  } else if (start) {
    body = <EventPay eventId={e.id} start={start} onBusy={onBusy} onPaid={() => setDone(true)} />
  } else if (status) {
    body = (
      <button type="button" className="ev-modal__btn ev-reg__btn" disabled={working} onClick={price > 0 ? startPayment : register}>
        {working ? 'One moment…' : price > 0 ? `Register · ${priceLabel(price)}` : 'Register'}
      </button>
    )
  }

  return (
    <div className="ev-reg">
      {body}
      {error && <p className="ev-reg__error" role="alert">{error}</p>}
      {!registered && price > 0 && (
        <p className="ev-reg__note">
          Have an event voucher? <a href={clubEvents}>Register in the Experience Club</a>.
        </p>
      )}
    </div>
  )
}

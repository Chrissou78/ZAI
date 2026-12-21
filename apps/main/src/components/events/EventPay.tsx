'use client'

import { useMemo, useState } from 'react'
import { loadStripe } from '@stripe/stripe-js'
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
import { priceLabel } from '@/lib/eventPrice'
import { call, confirmUrl, type EventPayStart } from '@/lib/eventRegistration'
import { stripeAppearance, stripeFonts } from '@/lib/stripeAppearance'

const PAID_NOT_REGISTERED =
  'Your payment went through, but we could not finish your registration yet. Please write to info@zai.ch: your payment is safe and we will register you.'

type Props = { eventId: string; start: EventPayStart; onPaid: () => void; onBusy: (busy: boolean) => void }

/** The card form for a paid event: Stripe takes the payment, then the club registers the member. */
export default function EventPay({ eventId, start, onPaid, onBusy }: Props) {
  const stripePromise = useMemo(
    () => loadStripe(start.publishableKey, start.stripeAccount ? { stripeAccount: start.stripeAccount } : undefined),
    [start.publishableKey, start.stripeAccount],
  )
  return (
    <Elements stripe={stripePromise} options={{ clientSecret: start.clientSecret, appearance: stripeAppearance, fonts: stripeFonts }}>
      <PayForm eventId={eventId} start={start} onPaid={onPaid} onBusy={onBusy} />
    </Elements>
  )
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

function PayForm({ eventId, start, onPaid, onBusy }: Props) {
  const stripe = useStripe()
  const elements = useElements()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const stop = (message: string) => {
    setError(message)
    setBusy(false)
    onBusy(false)
  }

  async function pay(ev: React.FormEvent) {
    ev.preventDefault()
    if (!stripe || !elements || busy) return
    setBusy(true)
    onBusy(true)
    setError(null)
    let failed: { message?: string } | undefined
    try {
      ;({ error: failed } = await stripe.confirmPayment({
        elements,
        // Only card, Apple Pay and Google Pay are offered (no redirect methods), so this address is a formality.
        confirmParams: { return_url: `${window.location.origin}/events#event-${encodeURIComponent(eventId)}` },
        redirect: 'if_required',
      }))
    } catch {
      return stop('We could not tell whether the payment went through. Please check your e-mail before trying again, or write to info@zai.ch.')
    }
    if (failed) return stop(failed.message ?? 'The payment did not go through. Nothing was charged.')

    // Paid. The club checks with Stripe and registers; one retry covers a payment Stripe is still settling.
    for (let attempt = 0; attempt < 2; attempt++) {
      const r = await call<{ registered: boolean }>(confirmUrl(start.paymentId), 'POST')
      if (r.ok) {
        setBusy(false)
        onBusy(false)
        onPaid()
        return
      }
      if (attempt === 0) await wait(2500)
    }
    stop(PAID_NOT_REGISTERED)
  }

  return (
    <form className="ev-pay" onSubmit={pay}>
      <PaymentElement />
      {error && <p className="ev-reg__error" role="alert">{error}</p>}
      <button type="submit" className="ev-modal__btn ev-reg__btn" disabled={!stripe || busy}>
        {busy ? 'Paying…' : `Pay ${priceLabel(start.amount)}`}
      </button>
    </form>
  )
}

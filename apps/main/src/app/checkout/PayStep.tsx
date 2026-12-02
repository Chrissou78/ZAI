'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { loadStripe, type Appearance } from '@stripe/stripe-js'
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
import { formatChf } from '@/lib/bag'
import type { CheckoutStart } from '@/lib/checkout'

// Tokens from src/styles/tokens.css: --ink, --paper, --btn-fill (burgundy), --line, --fg-2, Montserrat, square corners.
const appearance: Appearance = {
  theme: 'flat',
  variables: {
    colorPrimary: '#0a0a0a', colorBackground: '#ffffff', colorText: '#0a0a0a', colorTextSecondary: '#4a5368', colorDanger: '#7D1E2C',
    fontFamily: 'Montserrat, system-ui, sans-serif', borderRadius: '0px', spacingUnit: '4px',
  },
  rules: { '.Input': { border: '1px solid #d9d0bb' }, '.Label': { textTransform: 'uppercase', letterSpacing: '0.12em', fontSize: '11px' } },
}

export default function PayStep({ start, publishableKey }: { start: CheckoutStart; publishableKey: string }) {
  const stripePromise = useMemo(
    () => loadStripe(publishableKey, start.stripeAccount ? { stripeAccount: start.stripeAccount } : undefined),
    [publishableKey, start.stripeAccount],
  )
  return (
    <Elements stripe={stripePromise} options={{ clientSecret: start.clientSecret, appearance, fonts: [{ cssSrc: 'https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600&display=swap' }] }}>
      <PayForm start={start} />
    </Elements>
  )
}

function PayForm({ start }: { start: CheckoutStart }) {
  const stripe = useStripe()
  const elements = useElements()
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const done = `/checkout/done?order=${encodeURIComponent(start.orderId)}&t=${encodeURIComponent(start.token)}`

  async function pay(e: React.FormEvent) {
    e.preventDefault()
    if (!stripe || !elements) return
    setBusy(true)
    setError(null)
    const { error: err } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: `${window.location.origin}${done}` },
      redirect: 'if_required',
    })
    if (err) {
      setError(err.message ?? 'The payment did not go through. Nothing was charged.')
      setBusy(false)
      return
    }
    router.push(done)
  }

  return (
    <form className="co-pay" onSubmit={pay}>
      <p className="eyebrow">Payment — order {start.orderRef}</p>
      <PaymentElement />
      {error && <p className="co-error" role="alert">{error}</p>}
      <button type="submit" className="btn btn--accent co-pay__btn" disabled={!stripe || busy}>
        {busy ? 'Paying…' : `Pay ${formatChf(start.total)}`}
      </button>
      <p className="co-note mono">Your items are held for 30 minutes.</p>
    </form>
  )
}

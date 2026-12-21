import { NextResponse, type NextRequest } from 'next/server'
import { asMember, enc } from '@/lib/memberEvents'

export const dynamic = 'force-dynamic'

/**
 * Starts paying for an event: the club creates the Stripe payment (same fee and account as a club booking).
 * No voucher here: event vouchers are used in the Experience Club.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const publishableKey = process.env.VITE_STRIPE_PUBLIC_KEY || ''
  if (!publishableKey) return NextResponse.json({ error: 'payments_unavailable' }, { status: 503 })
  const { id } = await params
  return asMember(req, `/api/events/${enc(id)}/payment-intent`, {
    method: 'POST',
    pick: ({ data: p }) => ({
      clientSecret: p?.clientSecret ?? null,
      paymentId: p?.paymentId ?? null,
      amount: Number(p?.amount) || 0,
      stripeAccount: p?.stripeAccount ?? null,
      publishableKey,
    }),
  })
}

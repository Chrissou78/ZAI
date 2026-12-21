import type { NextRequest } from 'next/server'
import { asMember, enc } from '@/lib/memberEvents'

export const dynamic = 'force-dynamic'

/** After Stripe took the payment: the club checks it and registers the member. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ paymentId: string }> }) {
  const { paymentId } = await params
  return asMember(req, `/api/events/payments/${enc(paymentId)}/confirm`, { method: 'POST', pick: () => ({ registered: true }) })
}

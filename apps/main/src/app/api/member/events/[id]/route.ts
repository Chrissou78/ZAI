import type { NextRequest } from 'next/server'
import { memberPrice } from '@/lib/eventPrice'
import { asMember, enc } from '@/lib/memberEvents'

export const dynamic = 'force-dynamic'

/** The signed-in member's place on an event: registered, full, and what they would pay. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return asMember(req, `/api/events/${enc(id)}`, {
    pick: ({ data: e }) => ({
      registered: e?.registered === true,
      full: e?.full === true,
      price: memberPrice({ priceChf: e?.price, discountPriceChf: e?.discountPrice }).price,
    }),
  })
}

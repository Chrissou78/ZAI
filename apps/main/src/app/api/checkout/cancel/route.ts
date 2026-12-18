import { NextResponse, type NextRequest } from 'next/server'
import { ID_RE } from '@/lib/bag'
import { clubJson } from '@/lib/clubApi'

/* POST /api/checkout/cancel → club POST /api/shop/orders/:id/cancel (the buyer went back to edit: release the hold). */

export const dynamic = 'force-dynamic'
const NO_STORE = { 'Cache-Control': 'no-store' }

export async function POST(req: NextRequest) {
  let b: Record<string, unknown> = {}
  try { b = await req.json() } catch {}
  const id = typeof b.orderId === 'string' ? b.orderId : ''
  if (!ID_RE.test(id)) return NextResponse.json({ success: false, error: 'not_found' }, { status: 404, headers: NO_STORE })
  try {
    const r = await clubJson(`/api/shop/orders/${encodeURIComponent(id)}/cancel`, { method: 'POST', body: { token: b.token } })
    return NextResponse.json(r.body ?? { success: false, error: 'shop_unavailable' }, { status: r.body ? r.status : 502, headers: NO_STORE })
  } catch (e) {
    console.error('checkout/cancel:', e instanceof Error ? e.message : 'unknown error')
    return NextResponse.json({ success: false, error: 'shop_unavailable' }, { status: 502, headers: NO_STORE })
  }
}

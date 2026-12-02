import { NextResponse, type NextRequest } from 'next/server'
import { ID_RE } from '@/lib/bag'
import { clubJson } from '@/lib/clubApi'

export const dynamic = 'force-dynamic'
const NO_STORE = { 'Cache-Control': 'no-store' }

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id') ?? ''
  const t = req.nextUrl.searchParams.get('t') ?? ''
  if (!ID_RE.test(id)) return NextResponse.json({ success: false, error: 'not_found' }, { status: 404, headers: NO_STORE })
  try {
    const r = await clubJson(`/api/shop/orders/${encodeURIComponent(id)}?t=${encodeURIComponent(t)}`, { method: 'GET' })
    return NextResponse.json(r.body ?? { success: false, error: 'shop_unavailable' }, { status: r.body ? r.status : 502, headers: NO_STORE })
  } catch (e) {
    console.error('checkout/order:', e instanceof Error ? e.message : 'unknown error')
    return NextResponse.json({ success: false, error: 'shop_unavailable' }, { status: 502, headers: NO_STORE })
  }
}
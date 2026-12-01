import { NextResponse, type NextRequest } from 'next/server'
import { ID_RE, MAX_LINES } from '@/lib/bag'
import { getLineInfo } from '@/lib/catalog'

/*
 * GET /api/bag/lines?ids=<variantId>,<variantId>… → { lines: { [id]: LineInfo | null } }
 * The current name, label, image, price and availability of the bag's lines,
 * read server-side from the shop API (null = no longer on sale).
 */

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get('ids') ?? ''
  const ids = [...new Set(raw.split(',').filter(Boolean))]
  if (!ids.length || ids.length > MAX_LINES || !ids.every((id) => ID_RE.test(id))) {
    return NextResponse.json({ error: 'invalid_ids' }, { status: 400 })
  }
  try {
    const lines = await getLineInfo(ids)
    return NextResponse.json({ lines }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (e) {
    console.error('bag/lines:', e instanceof Error ? e.message : 'unknown error')
    return NextResponse.json({ error: 'shop_unavailable' }, { status: 502 })
  }
}

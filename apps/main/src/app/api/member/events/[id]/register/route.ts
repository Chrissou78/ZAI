import type { NextRequest } from 'next/server'
import { asMember, enc } from '@/lib/memberEvents'

export const dynamic = 'force-dynamic'

/** Registers the signed-in member for a free event (the club refuses a paid one). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return asMember(req, `/api/events/${enc(id)}/register`, { method: 'POST', pick: () => ({ registered: true }) })
}

import { createHash, timingSafeEqual } from 'node:crypto'
import { revalidateTag } from 'next/cache'
import { NextResponse } from 'next/server'

/*
 * Called by the club API after a shop change (notifyMain in api/_lib/shop.js):
 * POST { tags: ['shop'] } with the shared secret in x-revalidate-secret.
 */

const ALLOWED_TAGS = ['shop']
const MAX_BODY = 10_000

const digest = (s: string) => createHash('sha256').update(s).digest()

let warnedNoSecret = false

/** Logs the missing configuration once per process, not on every call. */
function warnIfNoSecret(): void {
  if (process.env.REVALIDATE_SECRET || warnedNoSecret) return
  warnedNoSecret = true
  console.warn('[revalidate] REVALIDATE_SECRET is not set; refusing all requests')
}

/** Constant-time comparison (hashing first so the lengths match). */
function secretMatches(given: string | null): boolean {
  const secret = process.env.REVALIDATE_SECRET
  if (!secret || given === null) return false
  return timingSafeEqual(digest(given), digest(secret))
}

export async function POST(req: Request) {
  warnIfNoSecret()
  if (!secretMatches(req.headers.get('x-revalidate-secret'))) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }
  const raw = await req.text()
  if (raw.length > MAX_BODY) return NextResponse.json({ error: 'too_large' }, { status: 413 })
  let tags: unknown
  try {
    tags = (JSON.parse(raw) as { tags?: unknown })?.tags
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }
  if (!Array.isArray(tags) || !tags.length || !tags.every((t) => ALLOWED_TAGS.includes(t as string))) {
    return NextResponse.json({ error: 'invalid_tags' }, { status: 400 })
  }
  const unique = [...new Set(tags as string[])]
  // Expire now (not stale-while-revalidate) so the next visit shows the admin's change.
  for (const t of unique) revalidateTag(t, { expire: 0 })
  return NextResponse.json({ revalidated: unique })
}

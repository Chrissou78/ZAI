import type { NextRequest } from 'next/server'

/** True unless the request names an Origin other than this site (browsers send one on cross-site POSTs). */
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin')
  if (!origin) return true
  const host = (req.headers.get('x-forwarded-host') || req.headers.get('host') || req.nextUrl.host).split(',')[0].trim().toLowerCase()
  try {
    return new URL(origin).host.toLowerCase() === host
  } catch {
    return false
  }
}

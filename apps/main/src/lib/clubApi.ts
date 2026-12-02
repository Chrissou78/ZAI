import 'server-only'

/*
 * Server-to-server calls to the club API for the checkout. ZAI_API_URL only:
 * never a default, so a misconfigured preview cannot place orders on the live club.
 */

export async function clubJson(path: string, init: { method: 'GET' | 'POST'; body?: unknown; jwt?: string }): Promise<{ status: number; body: any }> {
  const base = (process.env.ZAI_API_URL || '').replace(/\/+$/, '')
  if (!base) throw new Error('ZAI_API_URL is not set')
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (init.body !== undefined) headers['Content-Type'] = 'application/json'
  if (init.jwt) headers.Authorization = `Bearer ${init.jwt}`
  // The club starts checkouts only for callers with this secret (its MAIN_REVALIDATE_SECRET).
  if (process.env.REVALIDATE_SECRET) headers['x-main-site-secret'] = process.env.REVALIDATE_SECRET
  const res = await fetch(`${base}${path}`, {
    method: init.method,
    headers,
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  })
  let body: any = null
  try { body = await res.json() } catch {}
  return { status: res.status, body }
}
// Client side of event registration on the main site: calls and what to tell the visitor.

export type EventStatus = { registered: boolean; full: boolean; price: number }
export type EventPayStart = { clientSecret: string; paymentId: string; amount: number; stripeAccount: string | null; publishableKey: string }

export const UNREACHABLE = 'The Experience Club cannot be reached right now. Please try again in a moment.'

/** The sentence for a route's error: our own codes get wording, the club's messages are already sentences. */
export function messageFor(error: unknown): string {
  switch (error) {
    case 'signed_out':
      return 'Please sign in again.'
    case 'club_unavailable':
      return UNREACHABLE
    case 'payments_unavailable':
      return 'Card payments are not available right now. Please try again later.'
    case 'forbidden':
    case 'request_failed':
    case undefined:
    case null:
    case '':
      return 'That did not work. Please reload the page and try again.'
    default:
      return String(error)
  }
}

export type Result<T> = { ok: true; data: T } | { ok: false; status: number; message: string }

export async function call<T>(url: string, method: 'GET' | 'POST' = 'GET'): Promise<Result<T>> {
  let res: Response
  try {
    res = await fetch(url, {
      method,
      cache: 'no-store',
      ...(method === 'POST' ? { headers: { 'Content-Type': 'application/json' }, body: '{}' } : {}),
    })
  } catch {
    return { ok: false, status: 0, message: UNREACHABLE }
  }
  let body: any = null
  try {
    body = await res.json()
  } catch {}
  if (res.ok) return { ok: true, data: body as T }
  return { ok: false, status: res.status, message: messageFor(body?.error) }
}

const enc = encodeURIComponent
export const eventStatusUrl = (id: string) => `/api/member/events/${enc(id)}`
export const registerUrl = (id: string) => `/api/member/events/${enc(id)}/register`
export const payUrl = (id: string) => `/api/member/events/${enc(id)}/pay`
export const confirmUrl = (paymentId: string) => `/api/member/events/payments/${enc(paymentId)}/confirm`

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { UNREACHABLE, call, confirmUrl, eventStatusUrl, messageFor } from '@/lib/eventRegistration'

describe('messageFor', () => {
  it('words our own codes and keeps the club\'s sentences', () => {
    expect(messageFor('signed_out')).toBe('Please sign in again.')
    expect(messageFor('club_unavailable')).toBe(UNREACHABLE)
    expect(messageFor('payments_unavailable')).toMatch(/Card payments/)
    expect(messageFor(undefined)).toMatch(/did not work/)
    expect(messageFor('This event is full.')).toBe('This event is full.')
  })
})

describe('call', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  beforeEach(() => { fetchMock = vi.fn(); vi.stubGlobal('fetch', fetchMock) })
  afterEach(() => vi.unstubAllGlobals())

  it('returns the data on success and posts an empty JSON body', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ registered: true }), { status: 200 }))
    expect(await call('/x', 'POST')).toEqual({ ok: true, data: { registered: true } })
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'POST', body: '{}' })
  })

  it('returns the status and the sentence on failure', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: 'This event is full.' }), { status: 409 }))
    expect(await call('/x', 'POST')).toEqual({ ok: false, status: 409, message: 'This event is full.' })
    fetchMock.mockRejectedValue(new Error('offline'))
    expect(await call('/x')).toEqual({ ok: false, status: 0, message: UNREACHABLE })
  })

  it('encodes ids in the addresses', () => {
    expect(eventStatusUrl('a b/c')).toBe('/api/member/events/a%20b%2Fc')
    expect(confirmUrl('p 1')).toBe('/api/member/events/payments/p%201/confirm')
  })
})

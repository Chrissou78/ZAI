import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const revalidateTag = vi.fn()
vi.mock('next/cache', () => ({ revalidateTag: (...a: unknown[]) => revalidateTag(...a) }))

const { POST } = await import('@/app/api/revalidate/route')

const SECRET = 's3cret-value-for-tests'
const post = (body: unknown, secret?: string) =>
  POST(new Request('http://localhost/api/revalidate', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(secret !== undefined ? { 'x-revalidate-secret': secret } : {}) },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  }))

beforeEach(() => {
  process.env.REVALIDATE_SECRET = SECRET
  revalidateTag.mockClear()
})
afterEach(() => {
  delete process.env.REVALIDATE_SECRET
})

describe('POST /api/revalidate', () => {
  it('refreshes the shop tag with the right secret', async () => {
    const res = await post({ tags: ['shop'], paths: ['/collection'] }, SECRET)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ revalidated: ['shop'] })
    expect(revalidateTag).toHaveBeenCalledWith('shop', { expire: 0 })
  })

  it('refuses a missing or wrong secret', async () => {
    expect((await post({ tags: ['shop'] })).status).toBe(401)
    expect((await post({ tags: ['shop'] }, 'wrong')).status).toBe(401)
    expect((await post({ tags: ['shop'] }, `${SECRET}x`)).status).toBe(401)
    expect(revalidateTag).not.toHaveBeenCalled()
  })

  it('refuses everything when no secret is configured, and says so once per process', async () => {
    delete process.env.REVALIDATE_SECRET
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect((await post({ tags: ['shop'] }, '')).status).toBe(401)
    expect((await post({ tags: ['shop'] }, 'undefined')).status).toBe(401)
    expect((await post({ tags: ['shop'] })).status).toBe(401)
    expect(revalidateTag).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })

  it('accepts only the shop tag', async () => {
    expect((await post({ tags: ['other'] }, SECRET)).status).toBe(400)
    expect((await post({ tags: ['shop', 'other'] }, SECRET)).status).toBe(400)
    expect((await post({ tags: [] }, SECRET)).status).toBe(400)
    expect((await post({ tags: 'shop' }, SECRET)).status).toBe(400)
    expect((await post('not json', SECRET)).status).toBe(400)
    expect(revalidateTag).not.toHaveBeenCalled()
  })
})

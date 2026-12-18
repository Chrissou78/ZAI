import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { answer } from './fixtures/shop-api.mjs'
import { GET } from '@/app/api/bag/lines/route'

const get = (qs: string) => GET(new NextRequest(`http://localhost/api/bag/lines${qs}`))

beforeEach(() => {
  process.env.ZAI_API_URL = 'http://shop.test'
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const u = new URL(url)
    const [status, data] = answer(u.pathname, u.search)
    return new Response(JSON.stringify({ success: status === 200, data }), { status })
  }))
})
afterEach(() => { vi.unstubAllGlobals() })

describe('GET /api/bag/lines', () => {
  it('returns current details, null for variants no longer on sale', async () => {
    const res = await get('?ids=var-ski-suit-men-m-sand,var-ski-suit-men-m-black,gone')
    expect(res.status).toBe(200)
    const { lines } = await res.json()
    expect(lines['var-ski-suit-men-m-sand']).toMatchObject({ slug: 'ski-suit-men', label: 'M · Sand', price: 4900, inStock: true })
    expect(lines['var-ski-suit-men-m-black']).toMatchObject({ inStock: false })
    expect(lines.gone).toBeNull()
  })

  it('rejects missing, malformed or too many ids', async () => {
    expect((await get('')).status).toBe(400)
    expect((await get('?ids=')).status).toBe(400)
    expect((await get('?ids=a%20b')).status).toBe(400)
    expect((await get(`?ids=${Array.from({ length: 51 }, (_, i) => `v${i}`).join(',')}`)).status).toBe(400)
  })

  it('answers 502 when the shop API is down', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed') }))
    const res = await get('?ids=var-titan-160')
    expect(res.status).toBe(502)
    expect(await res.json()).toEqual({ error: 'shop_unavailable' })
  })
})

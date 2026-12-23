import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { answer, buildFixture } from './fixtures/shop-api.mjs'
import { toProduct, toEvent, toPastEvent, toStory } from '@/lib/shopApi'
import { galleryImages } from '@/lib/product'
import { getProducts, getProduct, getSoonProducts, allProducts, getEvents, getStories, getStory, getLineInfo } from '@/lib/catalog'

const API = 'http://shop.test'
const pub = (p: string) => path.join(__dirname, '..', 'public', p)

/** fetch answering like the shop API, from the fixture. */
function mockApi() {
  const calls: { url: string; init?: RequestInit & { next?: { revalidate?: number; tags?: string[] } } }[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init: init as never })
    const u = new URL(url)
    const [status, data] = answer(u.pathname, u.search)
    return new Response(JSON.stringify(status === 200 ? { success: true, data } : { success: false, error: 'not_found' }), { status })
  }))
  return calls
}

beforeEach(() => {
  process.env.ZAI_API_URL = `${API}/`
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('API product → Product', () => {
  const api = buildFixture().products
  const by = (slug: string) => toProduct(api.find((p) => p.slug === slug)!)

  it('keeps the field names the pages use', () => {
    const t = by('titan')
    expect(t).toMatchObject({
      slug: 'titan', name: 'zai Titan', group: 'ski', family: 'titan', price: 2960,
      img: '/assets/ski-titan.png', cardName: 'Titan', isNew: true, source: 'zai collection 2025/26',
    })
    expect(t.table?.map((r) => r.l)).toEqual([155, 160, 165, 170])
    expect(t.soon).toBe(false)
    expect(t.sizes).toBeUndefined()
  })

  it('carries the variants with availability, never stock numbers', () => {
    const t = by('titan')
    expect(t.variants.map((v) => v.label)).toEqual(['155 cm', '160 cm', '165 cm', '170 cm'])
    expect(t.variants[0]).toEqual({
      id: 'var-titan-155', sku: 'TITAN-155', label: '155 cm', lengthCm: 155, size: null, colour: null,
      price: 2960, inStock: false, low: false,
    })
    expect(t.variants[2]).toMatchObject({ inStock: true, low: true })
    expect(Object.keys(t.variants[0])).not.toContain('stock')
  })

  it('derives sizes and colours from the variants', () => {
    const suit = by('ski-suit-men')
    expect(suit.sizes).toEqual(['XS', 'S', 'M', 'L', 'XL', 'XXL'])
    expect(suit.colours).toEqual(['Sand', 'black', 'brown-blue'])
    expect(by('hoodie').colours).toEqual(['Dark red'])
    expect(by('helmet').sizes).toBeUndefined()
  })

  it('maps empty text and lists to absent, and keeps card images apart', () => {
    const onza = by('onza-black')
    expect(onza.table).toBeUndefined()
    expect(onza.pack).toBeUndefined()
    expect(onza.source).toBe('')
    expect(onza.note).toMatch(/Onza/)
    expect(by('helmet').img).toBe('/assets/acc-helmet-kask.png')
    expect(by('helmet').cardImg).toBe('/assets/keyed/acc-helmet-kask.png')
    expect(by('summit').isNew).toBeUndefined()
  })

  it('marks coming-soon items', () => {
    expect(by('summit-pro').soon).toBe(true)
  })

  it('tolerates missing optional fields', () => {
    const p = toProduct({ slug: 'x', name: 'X', grp: 'acc', priceChf: 10, status: 'live' } as never)
    expect(p).toMatchObject({ slug: 'x', name: 'X', group: 'acc', price: 10, body: [], variants: [], source: '', img: '' })
  })

  it('keeps a strip only when it is a list of spec names', () => {
    const base = { slug: 'x', name: 'X', grp: 'ski', priceChf: 10, status: 'live' }
    expect(toProduct({ ...base, strip: ['Waist', 'Radius'] } as never).strip).toEqual(['Waist', 'Radius'])
    expect(toProduct({ ...base, strip: { Waist: '90' } } as never).strip).toBeNull()
    expect(toProduct({ ...base, strip: 'Waist' } as never).strip).toBeNull()
    expect(toProduct({ ...base } as never).strip).toBeNull()
  })

  it('takes the extra images from the API and nothing else', () => {
    const base = { slug: 'x', name: 'X', grp: 'ski', priceChf: 10, status: 'live', imageUrl: '/a.png' }
    const p = toProduct({ ...base, gallery: ['/b.png', '', 5, '/c.png'] } as never)
    expect(p.gallery).toEqual(['/b.png', '/c.png'])
    expect(galleryImages(p)).toEqual(['/a.png', '/b.png', '/c.png'])
    expect(toProduct({ ...base } as never).gallery).toEqual([])
    expect(galleryImages(toProduct({ ...base, gallery: 'x' } as never))).toEqual(['/a.png'])
  })

  it('reads the arrivals setting and creation date, defaulting to Automatic', () => {
    const base = { slug: 'x', name: 'X', grp: 'ski', priceChf: 10, status: 'live' }
    expect(toProduct({ ...base, arrivals: 'always', createdAt: '2026-12-01T00:00:00.000Z' } as never)).toMatchObject({ arrivals: 'always', addedAt: '2026-12-01T00:00:00.000Z' })
    expect(toProduct({ ...base, arrivals: 'bogus' } as never).arrivals).toBe('auto')
    expect(toProduct({ ...base } as never)).toMatchObject({ arrivals: 'auto', addedAt: undefined })
  })
})

describe('catalogue (from the API)', () => {
  it('fetches with a 60 s revalidate and the shop tag', async () => {
    const calls = mockApi()
    await getProducts('ski')
    expect(calls[0].url).toBe(`${API}/api/shop/products`)
    expect(calls[0].init?.next).toEqual({ revalidate: 60, tags: ['shop'] })
  })

  it('matches the design list counts and order', async () => {
    mockApi()
    expect(await getProducts('ski')).toHaveLength(11)
    expect(await getProducts('apparel')).toHaveLength(10)
    expect(await getProducts('acc')).toHaveLength(8)
    expect(await getProducts()).toHaveLength(29)
    expect(await getSoonProducts('ski')).toHaveLength(3)
    expect(await getSoonProducts('apparel')).toHaveLength(2)
    expect(await getSoonProducts('acc')).toHaveLength(6)
    expect(await allProducts()).toHaveLength(40)
    expect((await getProducts('ski'))[0].slug).toBe('onza-black')
    expect((await getProducts('ski')).at(-1)?.slug).toBe('disruptor-orange')
  })

  it('has unique slugs and every image on disk', async () => {
    mockApi()
    const all = await allProducts()
    expect(new Set(all.map((p) => p.slug)).size).toBe(all.length)
    for (const p of all) {
      for (const f of [p.img, p.cardImg]) {
        if (!f) continue
        expect(fs.existsSync(pub(f)), `${p.slug} ${f}`).toBe(true)
      }
    }
  })

  it('reads one live product by slug; unknown and coming-soon give undefined', async () => {
    const calls = mockApi()
    expect((await getProduct('titan'))?.name).toBe('zai Titan')
    expect(calls[0].url).toBe(`${API}/api/shop/products/titan`)
    expect(await getProduct('nope')).toBeUndefined()
    expect(await getProduct('summit-pro')).toBeUndefined()
  })

  it('does not send a malformed slug to the API', async () => {
    const calls = mockApi()
    expect(await getProduct('../admin')).toBeUndefined()
    expect(calls).toHaveLength(0)
  })

  it('throws when the API is down or answers an error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed') }))
    await expect(getProducts()).rejects.toThrow(/shop API/)
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"success":false}', { status: 500 })))
    await expect(getProduct('titan')).rejects.toThrow(/500/)
  })

  it('treats a 404 on a list as an error (wrong API), but a 404 on a detail as not found', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"success":false,"error":"not_found"}', { status: 404 })))
    await expect(getProducts()).rejects.toThrow(/404/)
    await expect(getStories()).rejects.toThrow(/404/)
    await expect(getEvents()).rejects.toThrow(/404/)
    expect(await getProduct('titan')).toBeUndefined()
    expect(await getStory('a-story')).toBeUndefined()
  })

  it('throws when ZAI_API_URL is not set', async () => {
    delete process.env.ZAI_API_URL
    await expect(getProducts()).rejects.toThrow(/ZAI_API_URL/)
  })
})

describe('bag line info', () => {
  it('gives the current name, label, image, price and availability per variant id', async () => {
    mockApi()
    const info = await getLineInfo(['var-hoodie-s-dark-red', 'var-titan-160', 'var-lip-balm', 'var-summit-pro', 'nope'])
    expect(info['var-hoodie-s-dark-red']).toEqual({
      slug: 'hoodie', name: 'zai Hoodie', label: 'S · Dark red', img: '/assets/apparel-hoodie.jpg', price: 250, inStock: true, low: false,
    })
    expect(info['var-titan-160']).toBeNull() // skis are inquired about, never bought online
    expect(info['var-lip-balm']?.inStock).toBe(false)
    expect(info['var-summit-pro']).toBeNull() // coming soon: not orderable
    expect(info.nope).toBeNull()
  })
})

describe('events and journal', () => {
  it('maps an event to the card shape', () => {
    const e = toEvent({
      id: 'e1', title: 'zai Ski Experience Days in Samnaun', tag: 'community', location: 'Samnaun, Switzerland',
      date: '2026-12-07T12:00:00Z', description: 'Body text.\n\n07.–10.12.2026 · Hotel Chasa Montana*****',
      imageUrl: '/assets/quiz-corvatsch.jpg',
    })
    expect(e).toEqual({
      id: 'e1', d: '7', m: 'Dec', cat: 'Community', full: 'Monday, December 7, 2026', short: '07.12.2026',
      title: 'zai Ski Experience Days in Samnaun', place: 'Samnaun, Switzerland',
      body: 'Body text.', meta: '07.–10.12.2026 · Hotel Chasa Montana*****', img: '/assets/quiz-corvatsch.jpg',
      price: 0, was: null,
    })
    const t = toEvent({ id: 'e2', title: 'T', tag: 'test-days', location: 'X', date: '2026-10-21T12:00:00Z', description: '', imageUrl: '' })
    expect(t).toMatchObject({ d: '21', m: 'Oct', cat: 'Test days', body: '', meta: undefined })
    expect(t.img).toMatch(/^\/assets\//)
  })

  it('carries what a member pays for an event', () => {
    const base = { id: 'e3', title: 'Paid', date: '2026-12-23T09:30:00Z' }
    expect(toEvent({ ...base, priceChf: 1555, discountPriceChf: null })).toMatchObject({ price: 1555, was: null })
    expect(toEvent({ ...base, priceChf: 1555, discountPriceChf: 1200 })).toMatchObject({ price: 1200, was: 1555 })
  })

  it('maps a past event', () => {
    expect(toPastEvent({ id: 'p', title: 'zai Experience Day Zurich', tag: '', location: 'Zurich', date: '2026-07-24T12:00:00Z', description: '', imageUrl: '' }))
      .toEqual({ id: 'p', title: 'zai Experience Day Zurich', date: '24 July 2026', place: 'Zurich' })
  })

  it('maps a story', () => {
    const s = toStory(buildFixture().stories[0])
    expect(s).toEqual({
      slug: 'three-questions-for-christian-seiler', title: 'Three Questions for Christian Seiler', cat: 'Insights',
      date: 'Nov 20, 2025', excerpt: expect.stringMatching(/^On time, silence/), img: '/assets/seiler-benedikt-lab.jpg',
      body: [expect.stringMatching(/^On time/)], featured: true,
    })
  })

  it('shows the summary as the article when no article text was written', () => {
    const base = { slug: 's', title: 'S', publishedAt: '2026-12-01T12:00:00Z' }
    expect(toStory({ ...base, description: 'One.\n\nTwo.', body: [] }).body).toEqual(['One.', 'Two.'])
    expect(toStory({ ...base, description: 'Short.', body: ['Long.'] })).toMatchObject({ excerpt: 'Short.', body: ['Long.'] })
    expect(toStory({ ...base, description: '', body: null }).body).toEqual([])
  })

  it('reads events, the journal and one story', async () => {
    mockApi()
    const ev = await getEvents()
    expect(ev.upcoming.length + ev.past.length).toBe(3)
    const stories = await getStories()
    expect(stories).toHaveLength(9)
    expect((await getStory('a-ski-from-marble-part-2'))?.title).toBe('A Ski from Marble (Part 2)')
    expect(await getStory('nope')).toBeUndefined()
  })
})

/*
 * A stand-in for the shop API (api/shop/[...path].js) serving the seed catalogue
 * (src/lib/catalog.data.json) in the public API's shapes. Used by the unit tests
 * and to build or run the site without the club API:
 *
 *   node tests/fixtures/shop-api.mjs 4510
 *   ZAI_API_URL=http://127.0.0.1:4510 npx next build
 *
 * Variants follow scripts/seed-shop.mjs (one per ski length, size × colour, size,
 * colour, or a single "—" item). Stock is made up so the pages show every state:
 * a sold-out ski length and suit variant, and a few "only a few left".
 */
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const DATA = new URL('../../src/lib/catalog.data.json', import.meta.url)

/** SKUs out of stock / with only a few left in the fixture. */
export const SOLD_OUT = ['TITAN-155', 'SKI-SUIT-MEN-M-BLACK', 'LIP-BALM']
export const LOW = ['TITAN-165', 'SKI-SUIT-MEN-L-BLACK']

const token = (s) => String(s).toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, '')

function variantsFor(p) {
  const prefix = token(p.slug)
  const sizes = p.sizes ?? []
  const colours = p.colours ?? []
  let list
  if (p.grp === 'ski' && p.techTable?.length) {
    list = p.techTable.map((r) => ({ sku: `${prefix}-${r.l}`, label: `${r.l} cm`, lengthCm: r.l }))
  } else if (sizes.length && colours.length) {
    list = sizes.flatMap((size) => colours.map((colour) => ({
      sku: `${prefix}-${token(size)}-${token(colour)}`, label: `${size} · ${colour}`, size, colour,
    })))
  } else if (sizes.length) {
    list = sizes.map((size) => ({ sku: `${prefix}-${token(size)}`, label: size, size }))
  } else if (colours.length) {
    list = colours.map((colour) => ({ sku: `${prefix}-${token(colour)}`, label: colour, colour }))
  } else {
    list = [{ sku: prefix, label: '—' }]
  }
  return list.map((v, i) => ({
    id: `var-${v.sku.toLowerCase()}`,
    sku: v.sku,
    label: v.label,
    lengthCm: v.lengthCm ?? null,
    size: v.size ?? null,
    colour: v.colour ?? null,
    price: p.priceChf,
    inStock: !SOLD_OUT.includes(v.sku),
    low: LOW.includes(v.sku),
    position: i,
  }))
}

/** The API's view of the seed data at `now`. */
export function buildFixture(now = new Date()) {
  const data = JSON.parse(readFileSync(DATA, 'utf8'))
  const products = data.products.map((p) => ({
    id: `prod-${p.slug}`,
    slug: p.slug, grp: p.grp, family: p.family, status: p.status, position: p.position,
    name: p.name, tagline: p.tagline, surface: p.surface, core: p.core, lead: p.lead,
    body: p.body, specs: p.specs, strip: p.strip, extra: p.extra, techTable: p.techTable,
    binding: p.binding, pack: p.pack, note: p.note, source: p.source,
    priceChf: p.priceChf, imageUrl: p.imageUrl, card: p.card,
    variants: variantsFor(p),
  }))
  const yearAgo = new Date(now)
  yearAgo.setUTCFullYear(yearAgo.getUTCFullYear() - 1)
  const events = data.events.map((e, i) => ({
    id: `event-${i + 1}`, title: e.title, tag: e.tag, location: e.location, date: e.date,
    description: e.description, imageUrl: e.imageUrl, tier: e.tier, maxAttendees: e.maxAttendees,
  }))
  const upcoming = events.filter((e) => new Date(e.date) >= now).sort((a, b) => a.date.localeCompare(b.date))
  const past = events.filter((e) => new Date(e.date) < now && new Date(e.date) >= yearAgo)
    .sort((a, b) => b.date.localeCompare(a.date))
  const stories = data.stories.map((s, i) => ({
    id: `story-${i + 1}`, slug: s.slug, title: s.title, mediaType: 'article', category: s.category,
    description: s.description, mediaUrl: null, thumbnailUrl: s.thumbnailUrl, duration: null,
    publishedAt: s.publishedAt, featured: s.featured, body: s.body,
  })).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
  return { products, events: { upcoming, past }, stories }
}

/** Answers one API path the way api/shop/[...path].js does (public reads only). */
export function answer(pathname, search = '') {
  const f = buildFixture()
  const seg = pathname.replace(/^\/api\/shop\/?/, '').split('/').filter(Boolean)
  const grp = new URLSearchParams(search).get('grp')
  if (seg[0] === 'products' && seg.length === 1) {
    return [200, f.products.filter((p) => ['live', 'soon'].includes(p.status) && (!grp || p.grp === grp))]
  }
  if (seg[0] === 'products' && seg.length === 2) {
    const p = f.products.find((x) => x.slug === seg[1] && x.status === 'live')
    return p ? [200, p] : [404]
  }
  if (seg[0] === 'events' && seg.length === 1) return [200, f.events]
  if (seg[0] === 'journal' && seg.length === 1) return [200, f.stories]
  if (seg[0] === 'journal' && seg.length === 2) {
    const s = f.stories.find((x) => x.slug === seg[1])
    return s ? [200, s] : [404]
  }
  return [404]
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.argv[2] || process.env.PORT || 4510)
  createServer((req, res) => {
    const url = new URL(req.url, 'http://fixture')
    const [status, data] = req.method === 'GET' ? answer(url.pathname, url.search) : [404]
    res.writeHead(status, { 'content-type': 'application/json' })
    res.end(JSON.stringify(status === 200 ? { success: true, data } : { success: false, error: 'not_found' }))
    console.log(req.method, req.url, status)
  }).listen(port, '127.0.0.1', () => console.log(`shop API fixture on http://127.0.0.1:${port}`))
}

/*
 * One-off exporter: writes the design catalogue, events and journal stories to
 * src/lib/catalog.data.json, which scripts/seed-shop.mjs (repo root) loads into
 * the shared shop database. Run from apps/main:  npx tsx scripts/export-catalog.ts
 *
 * Products come from catalog.ts. Events come from the Upcoming component's
 * list; the journal stories are transcribed from app/journal/page.tsx (that
 * file keeps them inline), so keep the two in step if the design changes.
 */
import { writeFileSync } from 'node:fs'
import { allProducts } from '../src/lib/catalog'
import { ZAI_EVENTS } from '../src/components/events/Upcoming'

const out = new URL('../src/lib/catalog.data.json', import.meta.url)

const counters: Record<string, number> = {}
const products = allProducts().map((p) => {
  counters[p.group] = (counters[p.group] ?? 0) + 1
  return {
    slug: p.slug,
    name: p.name,
    grp: p.group,
    status: p.soon ? 'soon' : 'live',
    position: counters[p.group],
    family: p.family,
    priceChf: p.price,
    tagline: p.tagline,
    imageUrl: p.img,
    surface: p.surface,
    core: p.core,
    lead: p.lead,
    body: p.body,
    specs: p.specs ?? [],
    strip: p.strip ?? null,
    extra: p.extra ?? [],
    techTable: p.table ?? null,
    binding: p.binding ?? '',
    pack: p.pack ?? '',
    note: p.note ?? '',
    source: p.source === false || p.soon ? '' : 'zai collection 2025/26',
    sizes: p.sizes ?? [],
    colours: p.colours ?? [],
    card: {
      ...(p.cardName ? { name: p.cardName } : {}),
      ...(p.cardImg ? { img: p.cardImg } : {}),
      ...(p.cardKicker ? { kicker: p.cardKicker } : {}),
      ...(p.cardTerrain ? { terrain: p.cardTerrain } : {}),
      ...(p.cardTone ? { tone: p.cardTone } : {}),
      ...(p.isNew ? { isNew: true } : {}),
    },
  }
})

const EVENT_DATES: Record<string, string> = {
  'zai Ski Test Days in Courchevel': '2026-10-21T12:00:00Z',
  'zai Ski Experience Days in Samnaun': '2026-12-07T12:00:00Z',
  'zai Ski Test Days in Špindlerův Mlýn': '2026-12-30T12:00:00Z',
}
const events = ZAI_EVENTS.map((e) => {
  const date = EVENT_DATES[e.title]
  if (!date) throw new Error(`No date mapped for event "${e.title}"`)
  return {
    title: e.title,
    tag: e.cat.toLowerCase().replace(/\s+/g, '-'),
    location: e.place,
    date,
    description: [e.body, e.meta].filter(Boolean).join('\n\n'),
    imageUrl: e.img,
    tier: 'all',
    maxAttendees: 0,
  }
})

const stories = [
  { cat: 'Insights', date: '2025-11-20', title: 'Three Questions for Christian Seiler', img: '/assets/seiler-benedikt-lab.jpg', featured: true,
    text: "On time, silence, and the next pair — a conversation in the zai Lab with one of the team's longest-standing voices. Christian sits on the long ash table, rolls a strip of titanal between his fingers, and reminds us why patience is a material like any other." },
  { cat: 'Material', date: '2025-09-04', title: 'Cellulose instead of carbon: a new era in ski design', img: '/assets/journal-cellulose.jpg', text: "The lab in Spreitenbach tests a plant-based replacement for one of skiing's most reliable composites." },
  { cat: 'Anniversary', date: '2025-08-12', title: 'zai — a pioneer for 20 years', img: '/assets/journal-20-years.jpg', text: 'Two decades, one philosophy. A short look back at where we started and what stayed the same.' },
  { cat: 'Craft', date: '2025-06-18', title: 'A Ski from Marble (Part 2)', img: '/assets/journal-marble-2.jpg', text: 'Bonding a slab of stone to a moving object. The press, the press, and the press again.' },
  { cat: 'Apparel', date: '2025-05-02', title: 'The natural power of wool', img: '/assets/journal-wool.jpg', text: 'Loro Piana, Zimmerli, Polychromlab — three houses, one idea. Why we keep returning to the fibre.' },
  { cat: 'Community', date: '2025-03-21', title: 'Living the zai ski culture together', img: '', text: "Notes from a season of zai owners' weekends — Corvatsch, Disentis, Andermatt." },
  { cat: 'Craft', date: '2025-02-14', title: 'A Ski from Marble (Part 1)', img: '', text: 'How a quarried block of Carrara becomes a chord. Beginning the most stubborn ski we make.' },
  { cat: 'Design', date: '2025-01-09', title: 'How do you create a hint of nothing?', img: '', text: 'Negative space, the absent edge, and the quiet line. A short essay on subtraction.' },
  { cat: 'Essay', date: '2024-12-02', title: 'The search for the perfect ski', img: '', text: 'A ski cannot be perfect. The search is the point. Twenty-two years of trying not to arrive.' },
].map((s) => ({
  slug: s.title.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
  title: s.title,
  category: s.cat.toLowerCase(),
  description: s.text,
  thumbnailUrl: s.img,
  publishedAt: `${s.date}T09:00:00Z`,
  featured: !!s.featured,
  body: [s.text],
}))

writeFileSync(out, JSON.stringify({ products, events, stories }, null, 2) + '\n')
console.log(`Wrote ${products.length} products, ${events.length} events, ${stories.length} stories`)

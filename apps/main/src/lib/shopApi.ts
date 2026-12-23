import 'server-only'
import type { Group, Product, Variant } from '@/lib/product'
import type { PastEvent, Story, ZaiEvent } from '@/lib/content'
import { memberPrice } from '@/lib/eventPrice'

/*
 * The club's public shop API (api/shop/[...path].js), read server-side over
 * ZAI_API_URL. Responses are cached by Next for 60 s under the tag "shop"; the
 * club admin calls /api/revalidate after a change to refresh them at once.
 */

export const SHOP_TAG = 'shop'
const REVALIDATE_S = 60

export class ShopApiError extends Error {
  constructor(message: string) {
    super(`shop API: ${message}`)
    this.name = 'ShopApiError'
  }
}

function base(): string {
  const url = process.env.ZAI_API_URL
  if (!url) throw new ShopApiError('ZAI_API_URL is not set')
  return url.replace(/\/+$/, '')
}

/**
 * GET /api/shop/<path>: the response's data. A 404 gives null only when
 * nullOn404 is set (a detail such as products/<slug>); a list endpoint always
 * exists, so a 404 there means a wrong ZAI_API_URL and throws like any other
 * failure (ShopApiError) instead of looking like an empty shop.
 */
export async function shopGet<T>(path: string, { nullOn404 = false }: { nullOn404?: boolean } = {}): Promise<T | null> {
  const url = `${base()}/api/shop/${path}`
  let res: Response
  try {
    res = await fetch(url, { headers: { accept: 'application/json' }, next: { revalidate: REVALIDATE_S, tags: [SHOP_TAG] } })
  } catch (e) {
    throw new ShopApiError(`unreachable (${e instanceof Error ? e.message : 'network error'})`)
  }
  if (res.status === 404 && nullOn404) return null
  if (!res.ok) throw new ShopApiError(`/${path} answered ${res.status}`)
  let body: { success?: boolean; data?: T }
  try {
    body = await res.json()
  } catch {
    throw new ShopApiError(`/${path} answered with invalid JSON`)
  }
  if (!body || body.success !== true || body.data === undefined) throw new ShopApiError(`/${path} answered without data`)
  return body.data
}

// ── Products ──────────────────────────────────────────────────────────────

export interface ApiVariant {
  id: string
  sku: string
  label: string
  lengthCm: number | null
  size: string | null
  colour: string | null
  price: number
  inStock: boolean
  low: boolean
  position?: number
}

export interface ApiProduct {
  id?: string
  slug: string
  grp: Group
  family?: string
  status: 'live' | 'soon' | string
  position?: number
  name: string
  tagline?: string | null
  surface?: string | null
  core?: string | null
  lead?: string | null
  body?: string[] | null
  specs?: { k: string; v: string }[] | null
  strip?: string[] | null
  extra?: { k: string; v: string }[] | null
  techTable?: Product['table'] | null
  binding?: string | null
  pack?: string | null
  note?: string | null
  source?: string | null
  priceChf: number
  imageUrl?: string | null
  gallery?: unknown
  arrivals?: string | null
  createdAt?: string | null
  card?: { name?: string; img?: string; kicker?: string; terrain?: string; tone?: string; isNew?: boolean } | null
  variants?: ApiVariant[]
}

const text = (s: string | null | undefined) => s ?? ''
const optText = (s: string | null | undefined) => (s ? s : undefined)
const optList = <T,>(l: T[] | null | undefined) => (l && l.length ? l : undefined)
const distinct = (l: (string | null)[]) => [...new Set(l.filter((x): x is string => !!x))]

function toVariant(v: ApiVariant): Variant {
  return {
    id: v.id, sku: v.sku, label: v.label,
    lengthCm: v.lengthCm ?? null, size: v.size ?? null, colour: v.colour ?? null,
    price: Number(v.price), inStock: v.inStock === true, low: v.low === true,
  }
}

/** The API's product in the shape the pages use (field names of the phase-1 catalogue). */
export function toProduct(a: ApiProduct): Product {
  const card = a.card ?? {}
  const variants = (a.variants ?? []).map(toVariant)
  return {
    slug: a.slug,
    name: a.name,
    group: a.grp,
    family: text(a.family),
    price: Number(a.priceChf),
    tagline: text(a.tagline),
    img: text(a.imageUrl),
    // Extra images set in the admin (at most 4); unused slots simply do not exist.
    gallery: Array.isArray(a.gallery) ? a.gallery.filter((u): u is string => typeof u === 'string' && u !== '') : [],
    surface: text(a.surface),
    core: text(a.core),
    lead: text(a.lead),
    body: a.body ?? [],
    table: optList(a.techTable),
    extra: optList(a.extra),
    binding: optText(a.binding),
    note: optText(a.note),
    specs: optList(a.specs),
    // A list of spec names; anything else (an older row holding an object) means no strip.
    strip: Array.isArray(a.strip) ? a.strip.filter((k): k is string => typeof k === 'string') : null,
    sizes: optList(distinct(variants.map((v) => v.size))),
    colours: optList(distinct(variants.map((v) => v.colour))),
    pack: optText(a.pack),
    soon: a.status === 'soon',
    isNew: card.isNew ? true : undefined,
    cardName: optText(card.name),
    cardImg: optText(card.img),
    cardKicker: optText(card.kicker),
    cardTerrain: optText(card.terrain),
    cardTone: optText(card.tone),
    arrivals: a.arrivals === 'always' || a.arrivals === 'never' ? a.arrivals : 'auto',
    addedAt: optText(a.createdAt ?? undefined),
    source: text(a.source),
    variants,
  }
}

// ── Events and journal ────────────────────────────────────────────────────

export interface ApiEvent {
  id: string
  title: string
  tag?: string | null
  location?: string | null
  date: string
  description?: string | null
  imageUrl?: string | null
  priceChf?: number | null
  discountPriceChf?: number | null
}

export interface ApiStory {
  slug: string
  title: string
  category?: string | null
  description?: string | null
  thumbnailUrl?: string | null
  publishedAt: string
  featured?: boolean
  body?: string[] | null
}

const TZ = 'Europe/Zurich'
const EVENT_FALLBACK_IMG = '/assets/exp-carve.jpg'

const fmt = (iso: string, locale: string, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale, { timeZone: TZ, ...o }).format(new Date(iso))

/** "test-days" → "Test days" */
const label = (s: string | null | undefined) => {
  const t = text(s).replace(/[-_]+/g, ' ').trim()
  return t ? t[0].toUpperCase() + t.slice(1) : ''
}

/**
 * An upcoming event as the cards show it. The description's first paragraph is
 * the card text; any further paragraphs form the small detail line (dates, venue).
 */
export function toEvent(e: ApiEvent): ZaiEvent {
  const [body = '', ...rest] = text(e.description).split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean)
  return {
    id: e.id,
    d: fmt(e.date, 'en-US', { day: 'numeric' }),
    m: fmt(e.date, 'en-US', { month: 'short' }),
    cat: label(e.tag),
    full: fmt(e.date, 'en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
    short: fmt(e.date, 'de-CH', { day: '2-digit', month: '2-digit', year: 'numeric' }),
    title: e.title,
    place: text(e.location),
    body,
    meta: rest.length ? rest.join(' · ') : undefined,
    img: e.imageUrl || EVENT_FALLBACK_IMG,
    ...memberPrice(e),
  }
}

export function toPastEvent(e: ApiEvent): PastEvent {
  return {
    id: e.id,
    title: e.title,
    date: fmt(e.date, 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
    place: text(e.location),
  }
}

export function toStory(s: ApiStory): Story {
  return {
    slug: s.slug,
    title: s.title,
    cat: label(s.category),
    date: fmt(s.publishedAt, 'en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
    excerpt: text(s.description),
    img: text(s.thumbnailUrl),
    // No article text written: the summary is the article (the club does the same).
    body: s.body?.length ? s.body : text(s.description).split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean),
    featured: s.featured === true,
  }
}

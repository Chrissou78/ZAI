import 'server-only'
import { unstable_rethrow } from 'next/navigation'
import { connection } from 'next/server'
import type { LineInfo } from '@/lib/bag'
import type { PastEvent, Story, ZaiEvent } from '@/lib/content'
import type { Group, Product } from '@/lib/product'
import { shopGet, toEvent, toPastEvent, toProduct, toStory, type ApiEvent, type ApiProduct, type ApiStory } from '@/lib/shopApi'

/*
 * The product catalogue, events and journal, read from the shop API (server only).
 * Products are managed in the club admin (Admin → Store & Content → Shop).
 *
 * When the API cannot be reached during `next build`, the page asking for the
 * data is switched to rendering at request time instead of failing the build.
 * At run time the error propagates: Next keeps serving the last good page while
 * revalidating, and a page with no data yet shows the error boundary.
 */

export type { Group, Product, Variant } from '@/lib/product'

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/

const isBuild = () => process.env.NEXT_PHASE === 'phase-production-build'
let warnedAtBuild = false

async function load<T>(path: string, opts?: { nullOn404?: boolean }): Promise<T | null> {
  try {
    return await shopGet<T>(path, opts)
  } catch (e) {
    if (isBuild()) {
      if (!warnedAtBuild) console.warn(`[shop] ${e instanceof Error ? e.message : e} — pages render at request time instead`)
      warnedAtBuild = true
      await connection() // marks the page dynamic for this build
    }
    throw e
  }
}

async function list(): Promise<Product[]> {
  return ((await load<ApiProduct[]>('products')) ?? []).map(toProduct)
}

/** Live products, in the Shop's order; of one group when given. */
export async function getProducts(group?: Group): Promise<Product[]> {
  return (await list()).filter((p) => !p.soon && (!group || p.group === group))
}

/** The coming-soon items of a group, in the Shop's order. */
export async function getSoonProducts(group?: Group): Promise<Product[]> {
  return (await list()).filter((p) => p.soon && (!group || p.group === group))
}

/** Every entry, live and coming soon. */
export async function allProducts(): Promise<Product[]> {
  return list()
}

/** A live product by slug. Coming-soon items have no page, so they are not returned. */
export async function getProduct(slug: string): Promise<Product | undefined> {
  if (!SLUG_RE.test(slug)) return undefined
  const p = await load<ApiProduct>(`products/${slug}`, { nullOn404: true })
  return p && p.status === 'live' ? toProduct(p) : undefined
}

/** Slugs of the live products for generateStaticParams; [] when the API is unreachable at build. */
export async function productSlugs(): Promise<{ slug: string }[]> {
  try {
    return (await shopGet<ApiProduct[]>('products') ?? []).filter((p) => p.status === 'live').map((p) => ({ slug: p.slug }))
  } catch (e) {
    console.warn(`[shop] ${e instanceof Error ? e.message : e} — product pages render on first request`)
    return []
  }
}

/**
 * Current details of bag lines by variant id; null for a variant no longer on sale.
 * Skis are never on sale online (they are inquired about), so a ski left in a bag
 * from before shows as no longer available and stays out of the checkout.
 */
export async function getLineInfo(ids: string[]): Promise<Record<string, LineInfo | null>> {
  const byId = new Map<string, LineInfo>()
  for (const p of await getProducts()) {
    if (p.group === 'ski') continue
    for (const v of p.variants) {
      byId.set(v.id, { slug: p.slug, name: p.name, label: v.label, img: p.img, price: v.price, inStock: v.inStock, low: v.low })
    }
  }
  return Object.fromEntries(ids.map((id) => [id, byId.get(id) ?? null]))
}

// ── Events and journal (club content marked for the main site) ────────────

export async function getEvents(): Promise<{ upcoming: ZaiEvent[]; past: PastEvent[] }> {
  const e = (await load<{ upcoming: ApiEvent[]; past: ApiEvent[] }>('events')) ?? { upcoming: [], past: [] }
  return { upcoming: e.upcoming.map(toEvent), past: e.past.map(toPastEvent) }
}

/** Events for pages where they are only a block: falls back to "none yet" when the API fails. */
export async function getEventsSafe(): Promise<{ upcoming: ZaiEvent[]; past: PastEvent[] }> {
  try {
    return await getEvents()
  } catch (e) {
    unstable_rethrow(e)
    return { upcoming: [], past: [] }
  }
}

/** Journal stories, newest first. */
export async function getStories(): Promise<Story[]> {
  return ((await load<ApiStory[]>('journal')) ?? []).map(toStory)
}

export async function getStory(slug: string): Promise<Story | undefined> {
  if (!SLUG_RE.test(slug)) return undefined
  const s = await load<ApiStory>(`journal/${slug}`, { nullOn404: true })
  return s ? toStory(s) : undefined
}

/** Story slugs for generateStaticParams; [] when the API is unreachable at build. */
export async function storySlugs(): Promise<{ slug: string }[]> {
  try {
    return ((await shopGet<ApiStory[]>('journal')) ?? []).map((s) => ({ slug: s.slug }))
  } catch (e) {
    console.warn(`[shop] ${e instanceof Error ? e.message : e} — journal pages render on first request`)
    return []
  }
}

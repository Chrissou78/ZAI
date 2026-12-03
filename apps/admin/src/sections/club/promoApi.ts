import { api } from '../../lib/api'
import type { Promo, PromoStatus } from './promoUtil'

/*
 * The club's promos (the gift popup members see). Same calls as the club's own admin, on the
 * shared `api` client so the auth header and the one refresh retry apply.
 */

export interface AdminPromo extends Promo {
  status: PromoStatus
  claimCount: number
  pointsGiven: number
}

export interface PromoClaim {
  name: string
  email: string
  claimedAt: string
  points: number
}

export interface PromoInput {
  title: string
  message: string
  startsOn: string
  endsOn: string
  points: number
  bannerUrl: string
}

interface Envelope<T> { success?: boolean; data?: T; error?: string }

const enc = encodeURIComponent

/** The server's own message for a refused request, if it sent one. */
export function serverError(err: any): string | null {
  const data = err?.response?.data
  return data?.error || data?.detail || null
}

export async function fetchPromos(): Promise<{ promos: AdminPromo[]; memberCount: number }> {
  const r = await api.get<Envelope<{ promos: AdminPromo[]; memberCount: number }>>('/store/admin/promos')
  if (!r.data?.success || !r.data.data) throw new Error(r.data?.error || 'load failed')
  return r.data.data
}

export async function savePromo(id: string | null, input: PromoInput): Promise<Promo> {
  const r = id
    ? await api.put<Envelope<Promo>>(`/store/admin/promos/${enc(id)}`, input)
    : await api.post<Envelope<Promo>>('/store/admin/promos', input)
  if (!r.data?.success || !r.data.data) throw new Error(r.data?.error || 'save failed')
  return r.data.data
}

export async function removePromo(id: string): Promise<void> {
  const r = await api.delete<Envelope<unknown>>(`/store/admin/promos/${enc(id)}`)
  if (!r.data?.success) throw new Error(r.data?.error || 'remove failed')
}

export async function fetchClaims(id: string): Promise<PromoClaim[]> {
  const r = await api.get<Envelope<PromoClaim[]>>(`/store/admin/promos/${enc(id)}/claims`)
  if (!r.data?.success) throw new Error(r.data?.error || 'load failed')
  return r.data.data || []
}

/** Same upload the Deals page uses: JPG/PNG/WebP up to 8 MB, pinned to IPFS. */
export async function uploadBanner(dataUri: string): Promise<string> {
  const r = await api.post('/store/deals/admin/upload-image', { image: dataUri })
  const url = (r.data as any)?.data?.url
  if (!url) throw new Error((r.data as any)?.error || 'no url')
  return url
}

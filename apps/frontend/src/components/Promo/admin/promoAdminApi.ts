import { apiService } from '../../../services/api';
import type { Promo, PromoStatus } from '../promo';

export interface AdminPromo extends Promo {
  status: PromoStatus;
  claimCount: number;
  pointsGiven: number;
}

export interface PromoClaim {
  name: string;
  email: string;
  claimedAt: string;
  points: number;
}

export interface PromoInput {
  title: string;
  message: string;
  startsOn: string;
  endsOn: string;
  points: number;
  bannerUrl: string;
}

/** The server's own message for a refused request, if it sent one. */
export function serverError(err: any): string | null {
  const data = err?.response?.data;
  return data?.error || data?.detail || null;
}

export async function fetchPromos(): Promise<{ promos: AdminPromo[]; memberCount: number }> {
  const r = await apiService.get<{ promos: AdminPromo[]; memberCount: number }>('/store/admin/promos');
  if (!r.data?.success || !r.data.data) throw new Error(r.data?.error || 'load failed');
  return r.data.data;
}

export async function savePromo(id: string | null, input: PromoInput): Promise<Promo> {
  const r = id
    ? await apiService.put<Promo>(`/store/admin/promos/${encodeURIComponent(id)}`, input)
    : await apiService.post<Promo>('/store/admin/promos', input);
  if (!r.data?.success || !r.data.data) throw new Error(r.data?.error || 'save failed');
  return r.data.data;
}

export async function removePromo(id: string): Promise<void> {
  const r = await apiService.delete(`/store/admin/promos/${encodeURIComponent(id)}`);
  if (!r.data?.success) throw new Error(r.data?.error || 'remove failed');
}

export async function fetchClaims(id: string): Promise<PromoClaim[]> {
  const r = await apiService.get<PromoClaim[]>(`/store/admin/promos/${encodeURIComponent(id)}/claims`);
  if (!r.data?.success) throw new Error(r.data?.error || 'load failed');
  return r.data.data || [];
}

/** Same upload the Deals tab uses: JPG/PNG/WebP up to 8 MB, pinned to IPFS. */
export async function uploadBanner(dataUri: string): Promise<string> {
  const r = await apiService.post('/store/deals/admin/upload-image', { image: dataUri });
  const url = (r.data as any)?.data?.url;
  if (!url) throw new Error((r.data as any)?.error || 'no url');
  return url;
}

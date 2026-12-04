import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';

/*
 * The club's claim-request review: members claim a physical product with a proof of
 * purchase, an admin validates (which starts an NFT mint) or rejects. All calls go
 * through the shared `api` client so the auth header and the one refresh retry apply.
 */

export type ClaimStatus = 'pending' | 'minting' | 'validated' | 'rejected' | 'error';
export type ClaimFilter = 'pending' | 'validated' | 'rejected' | 'all';

export const CLAIM_FILTERS: ClaimFilter[] = ['pending', 'validated', 'rejected', 'all'];

export interface ClaimRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  productId: string | null;
  productName: string;
  status: ClaimStatus;
  adminNote: string | null;
  mintTx?: string | null;
  /** Set once the mint service queued the mint (the webhook settles it by this id). */
  nftId?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** A product of the club catalog (used to show a picture next to a claim). */
export interface CatalogProduct {
  id: string;
  name: string;
  image: string;
}

/** A product a claim can be validated against; `hidden` ones are switched off for members. */
export interface ClaimableProduct {
  rwaId: string;
  name: string;
  image: string;
  price: string;
  currency: string;
  contractAddress: string;
  createdAt: string;
  sortPosition: number | null;
  hidden: boolean;
}

export interface ExperienceCard {
  rwaId: string;
  name: string;
  image: string;
}

export interface ValidateResult {
  /** True when the mint was queued; false when the claim was recorded but minting did not start. */
  queued: boolean;
  mintError?: string;
  /** The mint service's HTTP status, when it answered. */
  mintStatus?: number;
  /** The mint service did not answer: the mint may be running, the claim stays 'minting'. */
  uncertain?: boolean;
}

/** The claim list has no envelope-free form: every endpoint answers `{ success, data }`. */
function unwrap<T>(body: any, fallback: string): T {
  if (!body?.success) throw new Error(body?.error || fallback);
  return body.data as T;
}

export async function fetchClaims(status: ClaimFilter): Promise<ClaimRequest[]> {
  const query = status === 'all' ? '' : `?status=${encodeURIComponent(status)}`;
  const res = await api.get(`/products/claim-requests${query}`);
  return unwrap<ClaimRequest[]>(res.data, 'Failed to load claims') || [];
}

export async function fetchCatalog(): Promise<CatalogProduct[]> {
  const res = await api.get('/products/catalog');
  return unwrap<CatalogProduct[]>(res.data, 'Failed to load catalog') || [];
}

/** All=1 so products switched off for members can still be picked for an older claim. */
export async function fetchClaimable(): Promise<ClaimableProduct[]> {
  const res = await api.get('/products/claimable?all=1');
  return unwrap<ClaimableProduct[]>(res.data, 'Failed to load products') || [];
}

export async function fetchExperienceCard(): Promise<ExperienceCard | null> {
  const res = await api.get('/products/experience-card');
  return unwrap<ExperienceCard | null>(res.data, 'Failed to load the Experience Card') || null;
}

/** Validating starts an NFT mint in the background. */
export async function validateClaim(id: string, body: { rwaId: string; adminNote: string }): Promise<ValidateResult> {
  const res = await api.post(`/products/claim-requests/${encodeURIComponent(id)}/validate`, body);
  const data = res.data as any;
  if (!data?.success) throw new Error(data?.error || 'Validation failed');
  if (data.queued) return { queued: true };
  const mintStatus = typeof data.mintResult?.status === 'number' ? data.mintResult.status : undefined;
  const uncertain = Boolean(data.mintResult?.uncertain) || data.status === 'minting';
  return {
    queued: false,
    mintError: data.mintResult?.error || undefined,
    ...(mintStatus !== undefined ? { mintStatus } : {}),
    ...(uncertain ? { uncertain: true } : {}),
  };
}

/** One claim as it is now (there is no single-claim endpoint: it is looked up in the full list). */
export async function fetchClaim(id: string): Promise<ClaimRequest | null> {
  const all = await fetchClaims('all');
  return all.find((c) => c.id === id) ?? null;
}

export async function rejectClaim(id: string, body: { adminNote: string }): Promise<void> {
  const res = await api.post(`/products/claim-requests/${encodeURIComponent(id)}/reject`, body);
  if (!(res.data as any)?.success) throw new Error((res.data as any)?.error || 'Rejection failed');
}

/** Replaces the whole picker order: every product in its new place, plus the switched-off ones. */
export async function saveClaimableOrder(order: string[], hidden: string[]): Promise<void> {
  const res = await api.put('/products/admin/claimable-order', { order, hidden });
  if (!(res.data as any)?.success) throw new Error((res.data as any)?.error || 'Save failed');
}

/** The decrypted proof image. Needs the Bearer token, so it cannot be a plain <img src>. */
export async function fetchProofBlob(id: string): Promise<Blob> {
  const res = await api.get(`/products/claim-proof/${encodeURIComponent(id)}`, { responseType: 'blob' });
  return res.data as Blob;
}

/** A localized message for a failed claims call: the common failures, else the fallback key. */
export function claimError(err: unknown, t: (key: string) => string, fallbackKey: string): string {
  return errorText(err, t, fallbackKey);
}

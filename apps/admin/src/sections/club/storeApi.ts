import { api } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { readAsDataUri } from '../main/shopApi';

/*
 * The club's member store: deals, collectibles, deal orders and manual points. All calls go
 * through the shared `api` client so the auth header and the one refresh retry apply.
 */

export { readAsDataUri };

/** The club API wraps every answer as { success, data } or { success: false, error }. */
interface Envelope<T> { success?: boolean; data?: T; error?: string }

function unwrap<T>(r: { data?: Envelope<T> }, fallback: string): T {
  if (!r.data?.success) throw new Error(r.data?.error || fallback);
  return r.data.data as T;
}

const enc = encodeURIComponent;

/** A localized message for a failed store call: the common failures, else the fallback key. */
export function storeError(err: unknown, t: (key: string) => string, fallbackKey: string): string {
  return errorText(err, t, fallbackKey);
}

/* ── Deals ──────────────────────────────────────────────── */

/** A deal as the list returns it; the form edits it as loose strings, see DealDraft. */
export interface Deal {
  id: string;
  title: string;
  description: string;
  category: string;
  price_chf: string | number;
  max_points_discount: number;
  discount_percent: number;
  image_url: string | null;
  ends_at: string | null;
  spots_total: number;
  spots_left?: number;
  featured: boolean;
  product_id: string | null;
  contract_address: string | null;
  points_only: boolean;
  points_price: number | string | null;
  active?: boolean;
}

/** What the deal form holds while editing: numbers may still be typed strings. */
export type DealDraft = Record<string, any>;

/** A product of the club catalog that a deal can be linked to. */
export interface CatalogItem {
  id: string;
  name: string;
  image: string;
  description: string;
  price: string;
  currency: string;
  contractAddress?: string;
}

/**
 * As an admin this endpoint also returns deactivated ("deleted") deals for audit.
 * Removing a deal is that same soft delete, so they are filtered out here or Remove
 * would appear to do nothing.
 */
export async function fetchDeals(): Promise<Deal[]> {
  const rows = unwrap<Deal[]>(await api.get<Envelope<Deal[]>>('/store/deals'), 'load failed') || [];
  return rows.filter((d) => d.active !== false);
}

/** Without the "experience club card" product, which is not a dealable item. */
export async function fetchCatalog(): Promise<CatalogItem[]> {
  const rows = unwrap<CatalogItem[]>(await api.get<Envelope<CatalogItem[]>>('/products/catalog'), 'load failed') || [];
  return rows.filter((p) => !p.name.toLowerCase().includes('experience club card'));
}

export async function saveDeal(id: string | null, input: DealDraft): Promise<void> {
  const r = id ? await api.put(`/store/deals/admin/${enc(id)}`, input) : await api.post('/store/deals/admin', input);
  unwrap(r, 'save failed');
}

/** Soft delete: the deal is deactivated, not erased. */
export async function archiveDeal(id: string): Promise<void> {
  unwrap(await api.delete(`/store/deals/admin/${enc(id)}`), 'archive failed');
}

/** JPG/PNG/WebP up to 8 MB, hosted by the club. */
export async function uploadDealImage(dataUri: string): Promise<string> {
  const r = await api.post('/store/deals/admin/upload-image', { image: dataUri });
  const url = (r.data as any)?.data?.url;
  if (!url) throw new Error((r.data as any)?.error || 'no url');
  return url;
}

/* ── Collectibles ───────────────────────────────────────── */

export interface CollectibleCard {
  id: string;
  cardNumber: number;
  name: string;
  rarity: string;
  pointsReward: number;
  locked?: boolean;
  lockReason?: string | null;
  claimed?: boolean;
  editionClosed?: boolean;
}

export interface CollectibleSeries {
  id: string;
  name: string;
  season: string | number;
  totalCards: number;
  claimedCount: number;
  cards: CollectibleCard[];
}

export async function fetchSeries(): Promise<CollectibleSeries[]> {
  return unwrap<CollectibleSeries[]>(await api.get('/store/collectibles/series'), 'load failed') || [];
}

/* ── Deal orders ────────────────────────────────────────── */

export interface ClubOrder {
  id: string; order_ref: string; status: string; fulfilment_status: 'to_process' | 'shipped' | string;
  shipped_at: string | null; points_used: number; amount_chf: string;
  points_only: boolean; created_at: string;
  ship_first_name: string | null; ship_family_name: string | null;
  ship_street: string | null; ship_postcode: string | null;
  ship_city: string | null; ship_country: string | null; ship_phone: string | null;
  item_title: string | null; item_category: string | null;
  member_name: string; member_email: string;
  profile_street: string | null; profile_postcode: string | null;
  profile_city: string | null; profile_country: string | null; profile_phone: string | null;
}

export interface ShipTo {
  captured: boolean;
  name: string;
  street: string;
  postcode: string;
  city: string;
  country: string;
  phone: string;
}

/** The captured address, falling back to the profile for older orders. */
export function shipTo(o: ClubOrder): ShipTo {
  const captured = !!(o.ship_street || o.ship_city);
  return {
    captured,
    name: [o.ship_first_name, o.ship_family_name].filter(Boolean).join(' ') || o.member_name,
    street: (captured ? o.ship_street : o.profile_street) || '',
    postcode: (captured ? o.ship_postcode : o.profile_postcode) || '',
    city: (captured ? o.ship_city : o.profile_city) || '',
    country: (captured ? o.ship_country : o.profile_country) || '',
    phone: (captured ? o.ship_phone : o.profile_phone) || '',
  };
}

export async function fetchClubOrders(): Promise<ClubOrder[]> {
  return unwrap<ClubOrder[]>(await api.get('/store/admin/orders'), 'load failed') || [];
}

export async function setClubOrderShipped(id: string, shipped: boolean): Promise<void> {
  unwrap(await api.post(`/store/admin/orders/${enc(id)}/ship`, { shipped }), 'update failed');
}

export interface MailStatus { configured: boolean; verified: boolean; inbox: string; error: string | null; hint?: string | null }

/** Order emails skip silently when mail is not set up; this is how the page can say so. */
export async function fetchMailStatus(): Promise<MailStatus | null> {
  const r = await api.get('/store/admin/notifications/status');
  return ((r.data as any)?.data as MailStatus | undefined) ?? null;
}

/* ── Points ─────────────────────────────────────────────── */

export interface Member { user_id: string; name: string; email: string; balance: number }

export interface PointsEntry {
  id: string;
  user_id: string;
  amount: number;
  description: string | null;
  related_id: string | null;
  created_at: string;
  name: string;
}

export interface GrantResult { amount: number; requested: number; granted: number; skippedAsDuplicate: number }

export async function fetchMembers(): Promise<Member[]> {
  return unwrap<Member[]>(await api.get('/store/admin/members'), 'load failed') || [];
}

/**
 * The same body the club sends. `batchId` makes a retry of one submission a no-op on the
 * server, so a lost response never awards twice.
 */
export async function grantPoints(input: { userIds: string[]; amount: number; note: string; batchId: string }): Promise<GrantResult> {
  const r = await api.post('/store/admin/points/grant', {
    userIds: input.userIds,
    amount: input.amount,
    note: input.note,
    batchId: input.batchId,
  });
  return unwrap<GrantResult>(r, 'grant failed');
}

/** What has been awarded or deducted by hand, newest first (the server returns the latest 100). */
export async function fetchPointsHistory(): Promise<PointsEntry[]> {
  return unwrap<PointsEntry[]>(await api.get('/store/admin/points/history'), 'load failed') || [];
}

/** One submission, identified by what it would write: the same inputs keep the same batch id. */
export interface Attempt { key: string; batchId: string }

export function grantKey(userIds: string[], amount: number, note: string): string {
  return JSON.stringify([[...userIds].sort(), amount, note]);
}

/**
 * The batch id for a submit: a retry of the same failed submission reuses the id; any change
 * to the members, amount or reason starts a new one. Clear the attempt after a success.
 */
export function attemptFor(prev: Attempt | null, key: string, newId: () => string): Attempt {
  return prev && prev.key === key ? prev : { key, batchId: newId() };
}

export function newBatchId(): string {
  const c = (globalThis as any).crypto;
  return c?.randomUUID?.() ?? `b-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

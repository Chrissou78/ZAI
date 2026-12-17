import { api } from '../../lib/api';
import { apiError, errorText } from '../../lib/errors';

export type ShopGroup = 'ski' | 'apparel' | 'acc';
export type ShopStatus = 'draft' | 'live' | 'soon' | 'archived';

export const SHOP_GROUPS: ShopGroup[] = ['ski', 'apparel', 'acc'];
export const SHOP_STATUSES: ShopStatus[] = ['draft', 'live', 'soon', 'archived'];

export interface Kv { k: string; v: string }
export interface TechRow { l: number; g: number; w: [number, number, number]; r: [string, string, string] }
export interface ProductCard { name?: string; img?: string; kicker?: string; terrain?: string; tone?: string; isNew?: boolean }

export interface AdminVariant {
  id: string;
  productId: string;
  sku: string;
  label: string;
  lengthCm: number | null;
  size: string | null;
  colour: string | null;
  priceChf: number | null;
  price: number;
  stock: number;
  position: number;
  active: boolean;
}

export interface AdminProduct {
  id: string;
  slug: string;
  grp: ShopGroup;
  family: string;
  status: ShopStatus;
  position: number;
  name: string;
  tagline: string;
  surface: string;
  core: string;
  lead: string;
  body: string[];
  specs: Kv[];
  strip: unknown;
  extra: Kv[];
  techTable: TechRow[] | null;
  binding: string;
  pack: string;
  note: string;
  source: string;
  priceChf: number;
  imageUrl: string;
  /** Extra images after the main one, at most 4. */
  gallery: string[];
  /** Home page "Latest arrivals": auto (newest fill), always or never. */
  arrivals: ArrivalsSetting;
  /** Set by the server; not sent back. */
  createdAt?: string;
  card: ProductCard;
  totalStock: number;
  lowVariants: number;
  variants: AdminVariant[];
}

export const ARRIVALS_SETTINGS = ['auto', 'always', 'never'] as const;
export type ArrivalsSetting = (typeof ARRIVALS_SETTINGS)[number];

/** The body the server validates for create and update. */
export type ProductInput = Omit<AdminProduct, 'id' | 'totalStock' | 'lowVariants' | 'variants' | 'createdAt'>;

export interface VariantInput {
  sku: string;
  label: string;
  lengthCm: number | null;
  size: string | null;
  colour: string | null;
  priceChf: number | null;
  position: number;
  active: boolean;
}

export interface StockMove {
  id: string;
  variantId: string;
  delta: number;
  reason: string;
  adminId: string | null;
  createdAt: string;
}

/** The club API wraps every answer as { success, data } or { success: false, error }. */
interface Envelope<T> { success?: boolean; data?: T; error?: string }

function unwrap<T>(r: { data?: Envelope<T> }, fallback: string): T {
  if (!r.data?.success) throw new Error(r.data?.error || fallback);
  return r.data.data as T;
}

const enc = encodeURIComponent;

/** Archived products are included so the Archived filter has something to show; callers hide them elsewhere. */
export async function fetchProducts(): Promise<AdminProduct[]> {
  return unwrap(await api.get<Envelope<AdminProduct[]>>('/shop/admin/products?includeArchived=1'), 'load failed');
}

export async function fetchProduct(id: string): Promise<AdminProduct> {
  return unwrap(await api.get<Envelope<AdminProduct>>(`/shop/admin/products/${enc(id)}`), 'load failed');
}

export async function saveProduct(id: string | null, input: ProductInput): Promise<AdminProduct> {
  const r = id
    ? await api.put<Envelope<AdminProduct>>(`/shop/admin/products/${enc(id)}`, input)
    : await api.post<Envelope<AdminProduct>>('/shop/admin/products', input);
  return unwrap(r, 'save failed');
}

export async function archiveProduct(id: string): Promise<void> {
  unwrap(await api.delete(`/shop/admin/products/${enc(id)}`), 'archive failed');
}

export async function reorderProducts(grp: ShopGroup, ids: string[]): Promise<void> {
  unwrap(await api.put('/shop/admin/products/order', { grp, ids }), 'reorder failed');
}

export async function createVariant(productId: string, input: VariantInput): Promise<AdminVariant> {
  return unwrap(await api.post<Envelope<AdminVariant>>(`/shop/admin/products/${enc(productId)}/variants`, input), 'save failed');
}

export async function updateVariant(id: string, input: VariantInput): Promise<AdminVariant> {
  return unwrap(await api.put<Envelope<AdminVariant>>(`/shop/admin/variants/${enc(id)}`, input), 'save failed');
}

export async function deleteVariant(id: string): Promise<'deleted' | 'deactivated'> {
  const d = unwrap<{ result: string }>(await api.delete(`/shop/admin/variants/${enc(id)}`), 'delete failed');
  return d.result === 'deactivated' ? 'deactivated' : 'deleted';
}

export async function adjustStock(id: string, delta: number, reason: string): Promise<number> {
  const d = unwrap<{ stock: number }>(await api.post(`/shop/admin/variants/${enc(id)}/stock`, { delta, reason }), 'adjust failed');
  return d.stock;
}

export async function fetchMoves(id: string): Promise<StockMove[]> {
  return unwrap(await api.get<Envelope<StockMove[]>>(`/shop/admin/variants/${enc(id)}/moves`), 'load failed');
}

/** Same upload the Deals tab uses: JPG/PNG/WebP up to 8 MB. */
export async function uploadImage(dataUri: string): Promise<string> {
  const r = await api.post('/store/deals/admin/upload-image', { image: dataUri });
  const url = (r.data as any)?.data?.url;
  if (!url) throw new Error((r.data as any)?.error || 'no url');
  return url;
}

export function readAsDataUri(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('read failed'));
    reader.readAsDataURL(file);
  });
}

/** Events kept in the club database (shown on the main site when flagged). */
export interface MainEvent {
  id: string;
  title: string;
  tag: string;
  location: string;
  date: string;
  description: string;
  image_url: string | null;
  tier: string;
  max_attendees: number;
  show_on_main: boolean;
}

export async function fetchMainEvents(): Promise<MainEvent[]> {
  return unwrap(await api.get<Envelope<MainEvent[]>>('/events/admin'), 'load failed');
}

export async function saveMainEvent(id: string | null, input: Partial<Omit<MainEvent, 'id'>>): Promise<void> {
  const r = id
    ? await api.put(`/events/admin/${enc(id)}`, input)
    : await api.post('/events/admin', input);
  unwrap(r, 'save failed');
}

export type OrderFilter = 'to_ship' | 'shipped' | 'pending' | 'expired' | 'cancelled' | 'all';
export interface ShopOrderLine { variantId: string; sku: string; productName: string; label: string; unitPrice: number; qty: number }
export interface ShopOrder {
  id: string; orderRef: string; userId: string | null; email: string; firstName: string; familyName: string;
  street: string; postcode: string; city: string; phone: string; country: string;
  subtotal: number; shipping: number; total: number;
  status: 'pending' | 'paid' | 'expired' | 'cancelled'; fulfilmentStatus: 'to_process' | 'shipped';
  stockConflict: boolean; includesCard: boolean; paymentIntentId: string | null;
  expiresAt: string; paidAt: string | null; shippedAt: string | null; createdAt: string;
  lines: ShopOrderLine[];
}

export async function fetchOrders(filter: OrderFilter): Promise<ShopOrder[]> {
  const q = filter === 'all' ? '' : `?filter=${filter}`;
  return unwrap(await api.get<Envelope<ShopOrder[]>>(`/shop/admin/orders${q}`), 'load failed');
}

/** A visitor's "Inquire ski" request from the main site's /ski-request form. */
export interface SkiRequest {
  id: string;
  name: string;
  email: string;
  phone: string;
  productId: string | null;
  productName: string;
  /** null when the product was deleted since. */
  productSlug: string | null;
  createdAt: string;
  handledAt: string | null;
}

export async function fetchSkiRequests(): Promise<SkiRequest[]> {
  return unwrap(await api.get<Envelope<SkiRequest[]>>('/shop/admin/ski-requests'), 'load failed');
}

export async function setSkiRequestHandled(id: string, handled: boolean): Promise<SkiRequest> {
  return unwrap(await api.put<Envelope<SkiRequest>>(`/shop/admin/ski-requests/${enc(id)}`, { handled }), 'save failed');
}

export async function setShipped(id: string, shipped: boolean): Promise<void> {
  unwrap(await api.post(`/shop/admin/orders/${enc(id)}/ship`, { shipped }), 'save failed');
}

/**
 * A message for an admin: the shop's own codes first, then the common failures (offline,
 * timeout, 5xx …), else the given fallback. Never the server's raw code or English text.
 */
export function describeError(
  err: any,
  t: (key: string) => string,
  fallbackKey = 'adminStore.common.saveFailed',
): string {
  const code = apiError(err);
  if (code === 'conflict') return t('adminStore.shop.errors.conflict');
  if (code === 'below_zero') return t('adminStore.shop.errors.belowZero');
  if (code === 'forbidden' || code === 'unauthorized') return t('adminStore.shop.errors.forbidden');
  if (code === 'not_found') return t('adminStore.shop.errors.notFound');
  if (code === 'not_paid') return t('adminStore.shop.orders.notPaid');
  if (code === 'internal_error') return t('adminStore.shop.errors.server');
  return errorText(err, t, fallbackKey);
}

/** The club API answers 503 shop_unavailable when the main-site shop is not set up on this server. */
export function isShopUnavailable(err: any): boolean {
  return err?.response?.status === 503 && err?.response?.data?.error === 'shop_unavailable';
}
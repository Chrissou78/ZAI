import type { CatalogItem, DealDraft } from './storeApi';

/**
 * Turn a displayed price into something a numeric column will accept: Swiss grouping can
 * arrive as U+0027 or U+2019, a value can carry a currency prefix or a non-breaking space,
 * and a decimal comma is common. Anything left over in a number input renders blank while
 * the bad string stays in state, so it is cleaned here.
 */
export function toNumericString(v: unknown): string {
  if (v == null) return '';
  let x = String(v).trim();
  if (!x) return '';
  x = x.replace(/['’  \s]/g, '');
  x = x.replace(/[A-Za-z]+/g, '');
  if (x.includes(',') && !x.includes('.')) x = x.replace(',', '.');
  else x = x.replace(/,/g, '');
  return x;
}

export function inferCategory(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('ski suit') || n.includes('hoodie') || n.includes('gilet') || n.includes('midlayer') || n.includes('shirt') || n.includes('beanie')) return 'apparel';
  if (n.includes('goggle') || n.includes('helmet') || n.includes('capalina') || n.includes('carbon')) return 'accessories';
  if (n.includes('experience')) return 'experience';
  return 'skis';
}

export const clampPercent = (v: unknown): number => Math.min(100, Math.max(0, parseInt(String(v), 10) || 0));

export function emptyDeal(): DealDraft {
  return {
    title: '', description: '', category: 'accessories', price_chf: '',
    max_points_discount: 0, discount_percent: 0, image_url: '', ends_at: '', spots_total: 0,
    featured: false, product_id: null, contract_address: '',
    points_only: false, points_price: '',
  };
}

/** An existing deal as the form holds it: numbers become strings the inputs can bind to. */
export function dealToDraft(d: DealDraft): DealDraft {
  return {
    ...d,
    price_chf: String(d.price_chf),
    points_only: d.points_only === true,
    points_price: d.points_price == null ? '' : String(d.points_price),
  };
}

/** Picking a product fills every product-derived field, including title and description. */
export function applyProduct(prev: DealDraft, product: CatalogItem): DealDraft {
  return {
    ...prev,
    product_id: product.id,
    title: product.name,
    description: product.description || `Exclusive deal on ${product.name}`,
    category: inferCategory(product.name),
    image_url: product.image || '',
    price_chf: product.price ? toNumericString(product.price) : prev.price_chf,
    contract_address: product.contractAddress || '',
  };
}

export type DealCheck =
  | { ok: true; payload: DealDraft }
  | { ok: false; error: 'pointsPriceRequired' | 'priceInvalid' | 'discountInvalid' };

/**
 * Validate the form and build exactly what the server stores. A points-only deal has no
 * money path: the server forces price_chf and max_points_discount to 0 and keeps only
 * points_price, so the same is sent here.
 */
export function buildDealPayload(editing: DealDraft): DealCheck {
  const pointsOnly = editing.points_only === true;
  const pointsPrice = Math.trunc(Number(editing.points_price));
  if (pointsOnly && (!Number.isFinite(pointsPrice) || pointsPrice <= 0)) return { ok: false, error: 'pointsPriceRequired' };

  const priceStr = toNumericString(editing.price_chf);
  const priceNum = Number(priceStr);
  if (!pointsOnly && (priceStr === '' || !Number.isFinite(priceNum) || priceNum < 0)) return { ok: false, error: 'priceInvalid' };

  const discountStr = toNumericString(editing.max_points_discount);
  const discountNum = discountStr === '' ? 0 : Number(discountStr);
  if (!pointsOnly && !Number.isFinite(discountNum)) return { ok: false, error: 'discountInvalid' };

  const payload = pointsOnly
    ? { ...editing, points_only: true, points_price: pointsPrice, price_chf: 0, max_points_discount: 0 }
    : {
        ...editing,
        points_only: false,
        points_price: 0,
        price_chf: priceNum,
        max_points_discount: Math.trunc(discountNum),
        discount_percent: clampPercent(editing.discount_percent),
      };
  return { ok: true, payload };
}

/** Image the picker may upload: JPG, PNG or WebP up to 8 MB. */
export function imageProblem(file: { type: string; size: number }): 'imageUploadTypeError' | 'imageUploadSizeError' | null {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return 'imageUploadTypeError';
  if (file.size > 8 * 1024 * 1024) return 'imageUploadSizeError';
  return null;
}

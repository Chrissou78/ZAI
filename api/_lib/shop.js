import { randomUUID } from 'crypto';
import { eventsClubColumns, eventsMainColumn, mediaMainColumns } from '../db.js';

/*
 * Shop data layer for the main site: products with variants (sizes, lengths,
 * colours), a stock audit trail, and the events / stories the club admin marks
 * for the main site.
 *
 * Stock only ever changes through adjustStock(): it locks the variant row,
 * refuses to go below zero and writes an audit row. The public mapping never
 * exposes the raw number, only inStock and low.
 */

export const LOW_STOCK_MAX = 2;
export const PRODUCT_GROUPS = ['ski', 'apparel', 'acc'];
export const PRODUCT_STATUSES = ['draft', 'live', 'soon', 'archived'];

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SKU_RE = /^[A-Z0-9-]{2,40}$/;
const PRICE_MAX = 1_000_000;
const TEXT_MAX = 2000;
const LIST_MAX = 100;
const CARD_STRINGS = ['name', 'img', 'kicker', 'terrain', 'tone'];

// ── Validation ────────────────────────────────────────────────────────────

const fail = (error) => ({ ok: false, error });
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string';

function isPrice(p) {
  return typeof p === 'number' && Number.isFinite(p) && p >= 0 && p <= PRICE_MAX
    && Math.abs(p * 100 - Math.round(p * 100)) < 1e-6;
}

function isImageUrl(u) {
  return u === '' || /^\/assets\/\S+$/.test(u) || /^https:\/\/\S+$/.test(u);
}

const isStringList = (v) => Array.isArray(v) && v.length <= LIST_MAX
  && v.every(s => isStr(s) && s.length <= 5000);
/** The spec keys shown in the product hero strip: 1 to 200 characters each. */
const isStripList = (v) => Array.isArray(v) && v.length <= LIST_MAX
  && v.every(s => isStr(s) && s.length >= 1 && s.length <= 200);
const isKvList = (v) => Array.isArray(v) && v.length <= LIST_MAX
  && v.every(o => isObject(o) && isStr(o.k) && isStr(o.v) && o.k.length <= 200 && o.v.length <= 1000);
const isTechTable = (v) => Array.isArray(v) && v.length <= LIST_MAX && v.every(o =>
  isObject(o) && Number.isInteger(o.l) && Number.isInteger(o.g)
  && Array.isArray(o.w) && o.w.length === 3 && o.w.every(Number.isInteger)
  && Array.isArray(o.r) && o.r.length === 3 && o.r.every(isStr));

function isCard(c) {
  if (!isObject(c)) return false;
  for (const k of CARD_STRINGS) {
    if (c[k] !== undefined && (!isStr(c[k]) || c[k].length > 500)) return false;
  }
  if (c.img !== undefined && !isImageUrl(c.img)) return false;
  return c.isNew === undefined || typeof c.isNew === 'boolean';
}

/** Extra product images besides the main one (5 in all). */
export const GALLERY_MAX = 4;

/** A product on the home page's Latest arrivals: auto (newest fill), always or never. */
export const ARRIVALS_SETTINGS = ['auto', 'always', 'never'];

/** Check an admin's product body; returns the cleaned value or an error. */
export function validateProductInput(body) {
  const b = body || {};
  if (!isStr(b.slug) || !isStr(b.name)) return fail('Slug and name must be text');
  const slug = b.slug.trim();
  const name = b.name.trim();
  if (!slug || slug.length > 80 || !SLUG_RE.test(slug)) {
    return fail('Slug must be lowercase letters, digits and single dashes, at most 80 characters');
  }
  if (!PRODUCT_GROUPS.includes(b.grp)) return fail('Group must be ski, apparel or acc');
  const status = b.status ?? 'draft';
  if (!PRODUCT_STATUSES.includes(status)) return fail('Status must be draft, live, soon or archived');
  if (!name || name.length > 120) return fail('Name must be 1 to 120 characters');
  const priceChf = b.priceChf ?? 0;
  if (!isPrice(priceChf)) {
    return fail(`Price must be from 0 to ${PRICE_MAX} with at most 2 decimals`);
  }
  const position = b.position ?? 0;
  if (!Number.isInteger(position) || position < 0 || position > 100_000) {
    return fail('Position must be a whole number');
  }

  const text = {};
  for (const k of ['family', 'tagline', 'surface', 'core', 'lead', 'binding', 'pack', 'note', 'source']) {
    const v = b[k] ?? '';
    if (!isStr(v) || v.length > TEXT_MAX) return fail(`${k} must be text of at most ${TEXT_MAX} characters`);
    text[k] = v.trim();
  }

  const body_ = b.body ?? [];
  if (!isStringList(body_)) return fail('Body must be a list of paragraphs');
  const specs = b.specs ?? [];
  if (!isKvList(specs)) return fail('Specs must be a list of {k, v} pairs');
  const extra = b.extra ?? [];
  if (!isKvList(extra)) return fail('Extra must be a list of {k, v} pairs');
  const strip = b.strip ?? null;
  if (strip !== null && !isStripList(strip)) {
    return fail(`Strip must be empty or a list of at most ${LIST_MAX} spec names (1 to 200 characters each)`);
  }
  const techTable = b.techTable ?? null;
  if (techTable !== null && !isTechTable(techTable)) {
    return fail('Tech table rows need l, g (whole numbers), w (3 whole numbers) and r (3 texts)');
  }
  const card = b.card ?? {};
  if (!isCard(card)) return fail('Card must be an object with text fields (img: empty, /assets/... or https) and an optional isNew flag');
  if (b.imageUrl !== undefined && b.imageUrl !== null && !isStr(b.imageUrl)) {
    return fail('Image must be empty, /assets/... or an https URL');
  }
  const imageUrl = (b.imageUrl ?? '').trim();
  if (!isImageUrl(imageUrl)) return fail('Image must be empty, /assets/... or an https URL');
  // Extra images after the main one. Absent = leave the saved ones alone on update.
  let gallery;
  if (b.gallery !== undefined && b.gallery !== null) {
    if (!Array.isArray(b.gallery) || !b.gallery.every(isStr)) return fail('Gallery must be a list of image addresses');
    gallery = b.gallery.map(u => u.trim()).filter(Boolean);
    if (gallery.length > GALLERY_MAX) return fail(`Gallery takes at most ${GALLERY_MAX} extra images`);
    if (!gallery.every(isImageUrl)) return fail('Gallery images must be /assets/... or https URLs');
  }
  // Absent = leave the saved setting alone on update ('auto' on create).
  const arrivals = b.arrivals ?? undefined;
  if (arrivals !== undefined && !ARRIVALS_SETTINGS.includes(arrivals)) return fail('Arrivals must be auto, always or never');

  return {
    ok: true,
    value: {
      slug, grp: b.grp, status, position, name, ...text, priceChf, imageUrl, gallery, arrivals,
      body: body_, specs, strip, extra, techTable, card,
    },
  };
}

/** Check a variant body (create or update); returns the cleaned value or an error. */
export function validateVariantInput(body) {
  const b = body || {};
  const sku = b.sku;
  if (!isStr(sku) || !SKU_RE.test(sku)) return fail('SKU must be 2 to 40 characters: A-Z, 0-9 and dashes');
  if (!isStr(b.label)) return fail('Label must be text');
  const label = b.label.trim();
  if (!label || label.length > 60) return fail('Label must be 1 to 60 characters');
  const lengthCm = b.lengthCm ?? null;
  if (lengthCm !== null && (!Number.isInteger(lengthCm) || lengthCm < 50 || lengthCm > 250)) {
    return fail('Length must be a whole number from 50 to 250');
  }
  const out = { sku, label, lengthCm };
  for (const k of ['size', 'colour']) {
    const v = b[k] ?? null;
    if (v !== null && (!isStr(v) || v.length > 40)) return fail(`${k} must be at most 40 characters`);
    out[k] = v === null || v.trim() === '' ? null : v.trim();
  }
  const priceChf = b.priceChf ?? null;
  if (priceChf !== null && !isPrice(priceChf)) {
    return fail(`Price must be empty or from 0 to ${PRICE_MAX} with at most 2 decimals`);
  }
  const position = b.position ?? 0;
  if (!Number.isInteger(position) || position < 0 || position > 100_000) {
    return fail('Position must be a whole number');
  }
  const active = b.active ?? true;
  if (typeof active !== 'boolean') return fail('Active must be true or false');
  return { ok: true, value: { ...out, priceChf, position, active } };
}

/** Check a stock adjustment body: a non-zero whole delta within ±10,000 and a reason. */
export function validateStockAdjustment(body) {
  const b = body || {};
  const { delta } = b;
  if (!isStr(b.reason)) return fail('Reason must be text');
  const reason = b.reason.trim();
  if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 10_000) {
    return fail('Change must be a non-zero whole number within 10,000');
  }
  if (!reason || reason.length > 200) return fail('Reason must be 1 to 200 characters');
  return { ok: true, value: { delta, reason } };
}

// ── Row mapping ───────────────────────────────────────────────────────────

const PRODUCT_COLUMNS = `p.id, p.slug, p.grp, p.family, p.status, p.position, p.name,
  p.tagline, p.surface, p.core, p.lead, p.body, p.specs, p.strip, p.extra,
  p.tech_table AS "techTable", p.binding, p.pack, p.note, p.source,
  p.price_chf AS "priceChf", p.image_url AS "imageUrl", p.gallery, p.card,
  p.arrivals, p.created_at AS "createdAt"`;

const VARIANT_COLUMNS = `v.id, v.product_id AS "productId", v.sku, v.label,
  v.length_cm AS "lengthCm", v.size, v.colour, v.price_chf AS "priceChf",
  v.stock, v.position, v.active`;

function mapProduct(row) {
  return { ...row, priceChf: Number(row.priceChf) };
}

const overridePrice = (v, productPrice) => (v.priceChf === null ? productPrice : Number(v.priceChf));

/** What a shopper may see of a variant: never the raw stock. */
function publicVariant(v, productPrice) {
  return {
    id: v.id, sku: v.sku, label: v.label, lengthCm: v.lengthCm, size: v.size, colour: v.colour,
    price: overridePrice(v, productPrice),
    inStock: v.stock > 0,
    low: v.stock > 0 && v.stock <= LOW_STOCK_MAX,
    position: v.position,
  };
}

/** What the admin sees: raw stock and the override as entered. */
function adminVariant(v, productPrice) {
  const { productId, priceChf, ...rest } = v;
  return {
    ...rest, productId,
    priceChf: priceChf === null ? null : Number(priceChf),
    price: overridePrice(v, productPrice),
  };
}

const VARIANT_ORDER = 'ORDER BY v.position, v.length_cm NULLS LAST, v.label, v.id';

async function variantsFor(db, productIds, { activeOnly }) {
  if (!productIds.length) return new Map();
  const r = await db.query(`
    SELECT ${VARIANT_COLUMNS} FROM shop_variants v
     WHERE v.product_id = ANY($1::text[]) ${activeOnly ? 'AND v.active' : ''}
     ${VARIANT_ORDER}
  `, [productIds]);
  const byProduct = new Map();
  for (const v of r.rows) {
    if (!byProduct.has(v.productId)) byProduct.set(v.productId, []);
    byProduct.get(v.productId).push(v);
  }
  return byProduct;
}

// ── Products: public reads ────────────────────────────────────────────────

export async function listProducts(db, { grp, statuses = ['live', 'soon'] } = {}) {
  const r = await db.query(`
    SELECT ${PRODUCT_COLUMNS} FROM shop_products p
     WHERE p.status = ANY($1::text[]) AND ($2::text IS NULL OR p.grp = $2)
     ORDER BY p.grp, p.position, p.name
  `, [statuses, grp ?? null]);
  const variants = await variantsFor(db, r.rows.map(p => p.id), { activeOnly: true });
  return r.rows.map(row => {
    const p = mapProduct(row);
    return { ...p, variants: (variants.get(p.id) || []).map(v => publicVariant(v, p.priceChf)) };
  });
}

export async function getProductBySlug(db, slug, { statuses = ['live'] } = {}) {
  const r = await db.query(`
    SELECT ${PRODUCT_COLUMNS} FROM shop_products p
     WHERE p.slug = $1 AND p.status = ANY($2::text[])
  `, [slug, statuses]);
  if (!r.rows[0]) return null;
  const p = mapProduct(r.rows[0]);
  const variants = await variantsFor(db, [p.id], { activeOnly: true });
  return { ...p, variants: (variants.get(p.id) || []).map(v => publicVariant(v, p.priceChf)) };
}

// ── Products: admin ───────────────────────────────────────────────────────

export async function adminListProducts(db, { includeArchived = false } = {}) {
  const r = await db.query(`
    SELECT ${PRODUCT_COLUMNS} FROM shop_products p
     WHERE ($1::boolean OR p.status <> 'archived')
     ORDER BY p.grp, p.position, p.name
  `, [includeArchived]);
  const variants = await variantsFor(db, r.rows.map(p => p.id), { activeOnly: false });
  return r.rows.map(row => {
    const p = mapProduct(row);
    const vs = (variants.get(p.id) || []).map(v => adminVariant(v, p.priceChf));
    const live = vs.filter(v => v.active);
    return {
      ...p,
      totalStock: live.reduce((n, v) => n + v.stock, 0),
      lowVariants: live.filter(v => v.stock > 0 && v.stock <= LOW_STOCK_MAX).length,
      variants: vs,
    };
  });
}

function productParams(i) {
  return [
    i.slug, i.grp, i.family ?? '', i.status ?? 'draft', i.position ?? 0, i.name,
    i.tagline ?? '', i.surface ?? '', i.core ?? '', i.lead ?? '',
    JSON.stringify(i.body ?? []), JSON.stringify(i.specs ?? []),
    i.strip == null ? null : JSON.stringify(i.strip),
    JSON.stringify(i.extra ?? []),
    i.techTable == null ? null : JSON.stringify(i.techTable),
    i.binding ?? '', i.pack ?? '', i.note ?? '', i.source ?? '',
    i.priceChf ?? 0, i.imageUrl ?? '', JSON.stringify(i.card ?? {}),
  ];
}

/** `input` is a validateProductInput value. A duplicate slug rejects with pg code 23505. */
export async function createProduct(db, input) {
  const r = await db.query(`
    INSERT INTO shop_products AS p
      (id, slug, grp, family, status, position, name, tagline, surface, core, lead,
       body, specs, strip, extra, tech_table, binding, pack, note, source,
       price_chf, image_url, card, gallery, arrivals)
    VALUES ($23, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15,
            $16, $17, $18, $19, $20, $21, $22, $24::jsonb, $25)
    RETURNING ${PRODUCT_COLUMNS}
  `, [...productParams(input), randomUUID(), JSON.stringify(input.gallery ?? []), input.arrivals ?? 'auto']);
  return mapProduct(r.rows[0]);
}

export async function updateProduct(db, id, input) {
  const r = await db.query(`
    UPDATE shop_products AS p
       SET slug = $1, grp = $2, family = $3, status = $4, position = $5, name = $6,
           tagline = $7, surface = $8, core = $9, lead = $10, body = $11, specs = $12,
           strip = $13, extra = $14, tech_table = $15, binding = $16, pack = $17,
           note = $18, source = $19, price_chf = $20, image_url = $21, card = $22,
           gallery = COALESCE($24::jsonb, gallery), arrivals = COALESCE($25, arrivals),
           updated_at = NOW()
     WHERE p.id = $23
    RETURNING ${PRODUCT_COLUMNS}
  `, [...productParams(input), id, input.gallery == null ? null : JSON.stringify(input.gallery),
      input.arrivals ?? null]);
  return r.rows[0] ? mapProduct(r.rows[0]) : null;
}

/** Soft delete: the product leaves every listing, its orders and history stay. */
export async function archiveProduct(db, id) {
  const r = await db.query(
    "UPDATE shop_products SET status = 'archived', updated_at = NOW() WHERE id = $1 AND status <> 'archived'",
    [id]);
  return r.rowCount === 1;
}

/** Positions 1..n in the order given, within one group, in a single statement. */
export async function reorderProducts(db, grp, ids) {
  // Invalid input changes nothing and returns false: a non-array, a non-string
  // id, or a duplicate id (which would give one product two positions).
  if (!Array.isArray(ids) || !ids.every(isStr) || new Set(ids).size !== ids.length) return false;
  await db.query(`
    UPDATE shop_products p SET position = t.ord::int, updated_at = NOW()
      FROM unnest($2::text[]) WITH ORDINALITY AS t(id, ord)
     WHERE p.id = t.id AND p.grp = $1
  `, [grp, ids]);
  return true;
}

// ── Variants ──────────────────────────────────────────────────────────────

async function productPrice(db, productId) {
  const r = await db.query('SELECT price_chf FROM shop_products WHERE id = $1', [productId]);
  return r.rows[0] ? Number(r.rows[0].price_chf) : 0;
}

/** Starts at stock 0: stock is only ever set through adjustStock. Duplicates reject with 23505. */
export async function createVariant(db, productId, input) {
  const r = await db.query(`
    INSERT INTO shop_variants AS v
      (id, product_id, sku, length_cm, size, colour, label, price_chf, position, active)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    RETURNING ${VARIANT_COLUMNS}
  `, [randomUUID(), productId, input.sku, input.lengthCm ?? null, input.size ?? null,
    input.colour ?? null, input.label, input.priceChf ?? null, input.position ?? 0,
    input.active ?? true]);
  return adminVariant(r.rows[0], await productPrice(db, productId));
}

export async function updateVariant(db, id, input) {
  const r = await db.query(`
    UPDATE shop_variants AS v
       SET sku = $2, length_cm = $3, size = $4, colour = $5, label = $6,
           price_chf = $7, position = $8, active = $9
     WHERE v.id = $1
    RETURNING ${VARIANT_COLUMNS}
  `, [id, input.sku, input.lengthCm ?? null, input.size ?? null, input.colour ?? null,
    input.label, input.priceChf ?? null, input.position ?? 0, input.active ?? true]);
  if (!r.rows[0]) return null;
  return adminVariant(r.rows[0], await productPrice(db, r.rows[0].productId));
}

/**
 * A variant that never held stock is deleted; one with stock or a stock history
 * is only deactivated, so the audit trail and past orders keep their reference.
 * Returns null when the variant does not exist.
 */
export async function deleteOrDeactivateVariant(db, id) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    // The lock serialises against adjustStock, so stock and history cannot change under us.
    const r = await client.query(`
      SELECT v.stock, EXISTS (SELECT 1 FROM shop_stock_moves m WHERE m.variant_id = v.id) AS moved
        FROM shop_variants v WHERE v.id = $1 FOR UPDATE OF v
    `, [id]);
    if (!r.rows[0]) { await client.query('ROLLBACK'); return null; }
    let result;
    if (r.rows[0].stock === 0 && !r.rows[0].moved) {
      await client.query('DELETE FROM shop_variants WHERE id = $1', [id]);
      result = 'deleted';
    } else {
      await client.query('UPDATE shop_variants SET active = FALSE WHERE id = $1', [id]);
      result = 'deactivated';
    }
    await client.query('COMMIT');
    return result;
  } catch (e) { await client.query('ROLLBACK').catch(() => {}); throw e; }
  finally { client.release(); }
}

// ── Stock ─────────────────────────────────────────────────────────────────

/** The only way stock changes: row lock, never below zero, one audit row per change. */
export async function adjustStock(pool, variantId, delta, reason, adminId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const r = await client.query('SELECT stock FROM shop_variants WHERE id = $1 FOR UPDATE', [variantId]);
    if (!r.rowCount) { await client.query('ROLLBACK'); return { status: 'not_found' }; }
    const next = r.rows[0].stock + delta;
    if (next < 0) { await client.query('ROLLBACK'); return { status: 'below_zero', stock: r.rows[0].stock }; }
    await client.query('UPDATE shop_variants SET stock = $2 WHERE id = $1', [variantId, next]);
    await client.query(
      'INSERT INTO shop_stock_moves (id, variant_id, delta, reason, admin_id) VALUES ($1,$2,$3,$4,$5)',
      [randomUUID(), variantId, delta, reason, adminId || null]);
    await client.query('COMMIT');
    return { status: 'ok', stock: next };
  } catch (e) { await client.query('ROLLBACK').catch(() => {}); throw e; }
  finally { client.release(); }
}

/** Newest first. */
export async function listStockMoves(db, variantId) {
  const r = await db.query(`
    SELECT id, variant_id AS "variantId", delta, reason, admin_id AS "adminId", created_at AS "createdAt"
      FROM shop_stock_moves WHERE variant_id = $1
     ORDER BY created_at DESC, id
     LIMIT 200
  `, [variantId]);
  return r.rows;
}

// ── Club content shown on the main site ───────────────────────────────────

const iso = (d) => (d instanceof Date ? d.toISOString() : d);

// Prices only exist with the club columns; without them every event is free.
const eventColumns = () => `id, title, tag, location, date, description,
  COALESCE(image_url, '') AS "imageUrl", tier, max_attendees AS "maxAttendees",
  ${eventsClubColumns()
    ? `COALESCE(price_chf, 0)::float8 AS "priceChf", discount_price_chf::float8 AS "discountPriceChf"`
    : `0::float8 AS "priceChf", NULL::float8 AS "discountPriceChf"`}`;

function mapEvent(row) {
  return { ...row, date: iso(row.date) };
}

/** Events marked for the main site: everything ahead, and the last 12 months behind. */
export async function listMainEvents(db, now = new Date()) {
  // initDB could not add events.show_on_main: nothing is marked for the main site.
  if (!eventsMainColumn()) return { upcoming: [], past: [] };
  const from = new Date(now);
  from.setUTCFullYear(from.getUTCFullYear() - 1);
  const [up, past] = await Promise.all([
    db.query(`SELECT ${eventColumns()} FROM events
               WHERE show_on_main AND date >= $1 ORDER BY date ASC, id`, [now]),
    db.query(`SELECT ${eventColumns()} FROM events
               WHERE show_on_main AND date < $1 AND date >= $2 ORDER BY date DESC, id`, [now, from]),
  ]);
  return { upcoming: up.rows.map(mapEvent), past: past.rows.map(mapEvent) };
}

const STORY_COLUMNS = `id, slug, title, media_type AS "mediaType", category, description,
  media_url AS "mediaUrl", thumbnail_url AS "thumbnailUrl", duration,
  published_at AS "publishedAt", featured, body, exclusive`;

/** The public shape: a members-only (exclusive) story never gives away its media link. */
function mapStory(row) {
  const { exclusive, mediaUrl, ...rest } = row;
  return {
    ...rest,
    ...(exclusive === false ? { mediaUrl } : {}),
    publishedAt: iso(row.publishedAt),
  };
}

export async function listMainStories(db) {
  if (!mediaMainColumns()) return [];
  const r = await db.query(`
    SELECT ${STORY_COLUMNS} FROM media_stories
     WHERE show_on_main AND active AND slug IS NOT NULL AND published_at <= NOW()
     ORDER BY published_at DESC, id
  `);
  return r.rows.map(mapStory);
}

export async function getMainStory(db, slug) {
  if (!mediaMainColumns()) return null;
  const r = await db.query(`
    SELECT ${STORY_COLUMNS} FROM media_stories
     WHERE show_on_main AND active AND slug = $1 AND published_at <= NOW()
  `, [slug]);
  return r.rows[0] ? mapStory(r.rows[0]) : null;
}

/**
 * The placement and main-site fields an admin may set on a club story:
 * show_in_club (bool), show_on_main (bool),
 * slug (product slug rule; "" or null clears it) and body (list of paragraphs).
 * Absent fields stay undefined so an update leaves them untouched.
 */
export function validateStoryMainFields(b) {
  const o = b || {};
  const value = {};
  if (o.show_on_main !== undefined) {
    if (typeof o.show_on_main !== 'boolean') return fail('show_on_main must be true or false');
    value.showOnMain = o.show_on_main;
  }
  if (o.show_in_club !== undefined) {
    if (typeof o.show_in_club !== 'boolean') return fail('show_in_club must be true or false');
    value.showInClub = o.show_in_club;
  }
  if (o.slug !== undefined) {
    if (o.slug === null || o.slug === '') value.slug = null;
    else if (!isStr(o.slug) || o.slug.trim().length > 80 || !SLUG_RE.test(o.slug.trim())) {
      return fail('Slug must be lowercase letters, digits and single dashes, at most 80 characters');
    } else value.slug = o.slug.trim();
  }
  if (o.body !== undefined) {
    if (!isStringList(o.body)) return fail('Body must be a list of paragraphs');
    value.body = o.body;
  }
  return { ok: true, value };
}

// ── Main-site cache refresh ───────────────────────────────────────────────

/**
 * Tell the main site its shop data changed (best effort). Skipped when
 * MAIN_SITE_URL or MAIN_REVALIDATE_SECRET is unset; times out after 5 s;
 * never throws, so an admin write never fails because of it.
 */
export async function notifyMain(paths = []) {
  const base = process.env.MAIN_SITE_URL;
  const secret = process.env.MAIN_REVALIDATE_SECRET;
  if (!base || !secret) return false;
  try {
    const res = await fetch(`${base.replace(/\/+$/, '')}/api/revalidate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-revalidate-secret': secret },
      body: JSON.stringify({ tags: ['shop'], paths }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) console.warn(`[shop] main-site revalidate answered ${res.status}`);
    return res.ok;
  } catch (e) {
    console.warn('[shop] main-site revalidate failed:', e.message);
    return false;
  }
}

import { randomBytes, randomUUID, timingSafeEqual } from 'crypto';
import { zoneFor, shippingFor, postcodeOk } from './shippingRates.js';

/*
 * Orders of the main-site shop: validation, the stock hold, payment
 * bookkeeping and the admin's reads. Pure database code — Stripe and mail
 * live in shopPayments.js / shopOrderMail.js and are tied together in
 * shopCheckout.js.
 *
 * Stock is held from the moment an order is created (status pending) until it
 * is paid, or given back when the order expires or is cancelled. Variant rows
 * are always locked in id order so two checkouts cannot deadlock.
 */

export const HOLD_MINUTES = 30;
export const MAX_LINES = 20;
export const MAX_QTY = 9;
export const MAX_PENDING_PER_EMAIL = 3;
export const ORDER_FILTERS = ['to_ship', 'shipped', 'pending', 'expired', 'cancelled'];

/** Orders whose goods come to this amount (before delivery) ship with a physical Experience Card (owner, 2026-12-04). */
export const EXPERIENCE_CARD_MIN_CHF = 500;

export function includesCard(amount) {
  const n = Number(amount);
  return Number.isFinite(n) && n >= EXPERIENCE_CARD_MIN_CHF;
}

const ID_RE = /^[A-Za-z0-9-]{1,64}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOKEN_RE = /^[0-9a-f]{64}$/;
const CONTACT_MAX = { email: 254, firstName: 80, familyName: 80, street: 160, postcode: 10, city: 80, phone: 40 };
/** Fields that may be empty: the postcode, where the country has none (postcodeOk decides). */
const OPTIONAL = new Set(['postcode']);

const round2 = (n) => Math.round(n * 100) / 100;

// ── Validation ────────────────────────────────────────────────────────────

/** Check a checkout body: lines (merged per variant, qty capped at 9) and the contact fields. */
export function validateCheckoutInput(body) {
  const b = body || {};
  const lines = b.lines;
  if (!Array.isArray(lines) || lines.length < 1 || lines.length > MAX_LINES) return { ok: false, error: 'invalid_lines' };
  const merged = new Map();
  for (const l of lines) {
    if (!l || typeof l !== 'object' || typeof l.variantId !== 'string' || !ID_RE.test(l.variantId)
      || !Number.isInteger(l.qty) || l.qty < 1 || l.qty > MAX_QTY) {
      return { ok: false, error: 'invalid_lines' };
    }
    merged.set(l.variantId, Math.min(MAX_QTY, (merged.get(l.variantId) || 0) + l.qty));
  }

  const c = b.contact && typeof b.contact === 'object' ? b.contact : {};
  const contact = {};
  const fields = new Set();
  for (const [k, max] of Object.entries(CONTACT_MAX)) {
    const v = typeof c[k] === 'string' ? c[k].trim() : '';
    if ((!v && !OPTIONAL.has(k)) || v.length > max) fields.add(k);
    contact[k] = v;
  }
  if (contact.email && !EMAIL_RE.test(contact.email)) fields.add('email');
  contact.country = c.country === undefined ? 'CH' : c.country;
  if (!zoneFor(contact.country)) fields.add('country');
  else if (!fields.has('postcode') && !postcodeOk(contact.country, contact.postcode)) fields.add('postcode');
  if (fields.size) return { ok: false, error: 'invalid_contact', fields: [...fields] };

  contact.email = contact.email.toLowerCase();
  return { ok: true, value: { lines: [...merged].map(([variantId, qty]) => ({ variantId, qty })), contact } };
}

// ── Helpers ───────────────────────────────────────────────────────────────

async function inTransaction(pool, fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

/** Thrown inside a transaction to roll it back and answer with a status. */
class Refusal extends Error {
  constructor(result) { super(result.status); this.result = result; }
}

async function writeMove(client, variantId, delta, reason, orderId) {
  await client.query(
    'INSERT INTO shop_stock_moves (id, variant_id, delta, reason, admin_id, order_id) VALUES ($1,$2,$3,$4,NULL,$5)',
    [randomUUID(), variantId, delta, reason, orderId]);
}

/**
 * Locks the variants (id order) and takes the quantities off stock, all or
 * nothing. Checks everything before writing, so a refusal changes nothing.
 * Returns { ok: true, rows: Map(variantId → row) } or { ok: false, variantIds }.
 */
async function reserve(client, orderId, orderRef, lines, what) {
  const ids = [...new Set(lines.map(l => l.variantId))].sort();
  const r = await client.query(`
    SELECT v.id, v.stock, v.sku, v.label, v.active, v.price_chf, p.name, p.price_chf AS product_price, p.status
      FROM shop_variants v JOIN shop_products p ON p.id = v.product_id
     WHERE v.id = ANY($1::text[])
     ORDER BY v.id
       FOR UPDATE OF v`, [ids]);
  const rows = new Map(r.rows.map(x => [x.id, x]));
  const bad = lines
    .filter(l => { const v = rows.get(l.variantId); return !v || !v.active || v.status !== 'live' || v.stock < l.qty; })
    .map(l => l.variantId);
  if (bad.length) return { ok: false, variantIds: bad };
  for (const l of [...lines].sort((x, y) => (x.variantId < y.variantId ? -1 : 1))) {
    await client.query('UPDATE shop_variants SET stock = stock - $2 WHERE id = $1', [l.variantId, l.qty]);
    await writeMove(client, l.variantId, -l.qty, `Order ${orderRef} ${what}`, orderId);
  }
  return { ok: true, rows };
}

// ── Checkout ──────────────────────────────────────────────────────────────

/** Creates a pending order and holds its stock for HOLD_MINUTES, in one transaction. */
export async function createPendingOrder(pool, { lines, contact: given, userId = null }) {
  // validateCheckoutInput always sets the country; callers that skip it get Switzerland.
  const contact = { ...given, country: given.country ?? 'CH' };
  try {
    return await inTransaction(pool, async (c) => {
      const pend = await c.query(
        `SELECT COUNT(*)::int AS n FROM shop_orders WHERE email = $1 AND status = 'pending' AND expires_at > NOW()`,
        [contact.email]);
      if (pend.rows[0].n >= MAX_PENDING_PER_EMAIL) throw new Refusal({ status: 'too_many_pending' });

      const id = randomUUID();
      const orderRef = (await c.query(`SELECT 'ZAI-M' || nextval('shop_order_ref_seq') AS ref`)).rows[0].ref;
      const token = randomBytes(32).toString('hex');
      // The order row first, so the stock moves can name it; totals follow below.
      await c.query(`
        INSERT INTO shop_orders (id, order_ref, token, user_id, email, first_name, family_name, street,
                                 postcode, city, phone, country, subtotal_chf, shipping_chf, total_chf,
                                 status, expires_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,0,0,0,'pending', NOW() + make_interval(mins => $13))`,
        [id, orderRef, token, userId, contact.email, contact.firstName, contact.familyName, contact.street,
          contact.postcode, contact.city, contact.phone, contact.country, HOLD_MINUTES]);

      // zai does not sell skis online: they are asked for through /ski-request.
      const skis = await c.query(`
        SELECT v.id FROM shop_variants v JOIN shop_products p ON p.id = v.product_id
         WHERE v.id = ANY($1::text[]) AND p.grp = 'ski' ORDER BY v.id`, [lines.map(l => l.variantId)]);
      if (skis.rows.length) throw new Refusal({ status: 'ski_not_sold', variantIds: skis.rows.map(r => r.id) });

      const res = await reserve(c, id, orderRef, lines, 'reserved');
      if (!res.ok) throw new Refusal({ status: 'unavailable', variantIds: res.variantIds });

      const priced = lines.map(l => {
        const v = res.rows.get(l.variantId);
        return { ...l, sku: v.sku, productName: v.name, label: v.label, unit: Number(v.price_chf ?? v.product_price) };
      });
      const subtotal = round2(priced.reduce((s, l) => s + l.unit * l.qty, 0));
      if (subtotal < 1) throw new Refusal({ status: 'invalid_total' });
      const shipping = shippingFor(contact.country, subtotal);
      if (shipping === null) throw new Refusal({ status: 'invalid_contact', fields: ['country'] });
      const total = round2(subtotal + shipping);

      for (const l of priced) {
        await c.query(`
          INSERT INTO shop_order_lines (id, order_id, variant_id, sku, product_name, label, unit_price_chf, qty)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [randomUUID(), id, l.variantId, l.sku, l.productName, l.label, l.unit, l.qty]);
      }
      await c.query('UPDATE shop_orders SET subtotal_chf = $2, shipping_chf = $3, total_chf = $4 WHERE id = $1',
        [id, subtotal, shipping, total]);
      return { status: 'ok', order: { id, orderRef, token, subtotal, shipping, total, email: contact.email } };
    });
  } catch (e) {
    if (e instanceof Refusal) return e.result;
    throw e;
  }
}

export async function attachPayment(db, orderId, paymentIntentId) {
  await db.query('UPDATE shop_orders SET stripe_payment_intent = $2, updated_at = NOW() WHERE id = $1', [orderId, paymentIntentId]);
}

/** Gives a pending order's stock back and marks it expired/cancelled. False when it was not pending. */
export async function releaseOrder(pool, orderId, to) {
  if (to !== 'expired' && to !== 'cancelled') throw new Error(`releaseOrder: bad status ${to}`);
  return inTransaction(pool, async (c) => {
    const o = await c.query('SELECT order_ref, status FROM shop_orders WHERE id = $1 FOR UPDATE', [orderId]);
    if (!o.rowCount || o.rows[0].status !== 'pending') return false;
    const lines = (await c.query(
      'SELECT variant_id, qty FROM shop_order_lines WHERE order_id = $1 ORDER BY variant_id', [orderId])).rows;
    for (const l of lines) {
      await c.query('UPDATE shop_variants SET stock = stock + $2 WHERE id = $1', [l.variant_id, l.qty]);
      await writeMove(c, l.variant_id, l.qty, `Order ${o.rows[0].order_ref} released (${to})`, orderId);
    }
    await c.query('UPDATE shop_orders SET status = $2, updated_at = NOW() WHERE id = $1', [orderId, to]);
    return true;
  });
}

/**
 * Marks an order paid. Idempotent. An order that had already been released
 * (paid just as its hold ran out) takes its stock again; when that stock is
 * gone it is still paid, with stock_conflict set for the team.
 */
export async function fulfilShopOrder(pool, orderId, paymentIntentId) {
  return inTransaction(pool, async (c) => {
    const o = (await c.query('SELECT order_ref, status FROM shop_orders WHERE id = $1 FOR UPDATE', [orderId])).rows[0];
    if (!o) return { status: 'not_found' };
    if (o.status === 'paid') return { status: 'already' };
    let conflict = false;
    if (o.status !== 'pending') {
      const lines = (await c.query(
        'SELECT variant_id AS "variantId", qty FROM shop_order_lines WHERE order_id = $1', [orderId])).rows;
      const r = await reserve(c, orderId, o.order_ref, lines, 'reserved again (paid after expiry)');
      conflict = !r.ok;
    }
    await c.query(`
      UPDATE shop_orders
         SET status = 'paid', paid_at = NOW(), stock_conflict = $3, updated_at = NOW(),
             stripe_payment_intent = COALESCE($2, stripe_payment_intent)
       WHERE id = $1`, [orderId, paymentIntentId || null, conflict]);
    return { status: 'paid', conflict };
  });
}

// ── Reads ─────────────────────────────────────────────────────────────────

const ORDER_COLUMNS = `o.id, o.order_ref AS "orderRef", o.token, o.user_id AS "userId", o.email,
  o.first_name AS "firstName", o.family_name AS "familyName", o.street, o.postcode, o.city, o.phone,
  o.country, o.subtotal_chf AS subtotal, o.shipping_chf AS shipping, o.total_chf AS total, o.status,
  o.fulfilment_status AS "fulfilmentStatus", o.stock_conflict AS "stockConflict",
  o.stripe_payment_intent AS "paymentIntentId", o.expires_at AS "expiresAt", o.paid_at AS "paidAt",
  o.shipped_at AS "shippedAt", o.created_at AS "createdAt"`;

async function withLines(db, rows) {
  if (!rows.length) return [];
  const r = await db.query(`
    SELECT order_id, variant_id AS "variantId", sku, product_name AS "productName", label,
           unit_price_chf AS "unitPrice", qty
      FROM shop_order_lines WHERE order_id = ANY($1::text[]) ORDER BY product_name, label`,
    [rows.map(o => o.id)]);
  const byOrder = new Map();
  for (const { order_id, ...l } of r.rows) {
    if (!byOrder.has(order_id)) byOrder.set(order_id, []);
    byOrder.get(order_id).push({ ...l, unitPrice: Number(l.unitPrice) });
  }
  return rows.map(o => ({
    ...o, subtotal: Number(o.subtotal), shipping: Number(o.shipping), total: Number(o.total),
    includesCard: includesCard(o.subtotal),
    lines: byOrder.get(o.id) || [],
  }));
}

export async function getOrder(db, id) {
  if (typeof id !== 'string' || !ID_RE.test(id)) return null;
  const r = await db.query(`SELECT ${ORDER_COLUMNS} FROM shop_orders o WHERE o.id = $1`, [id]);
  return (await withLines(db, r.rows))[0] || null;
}

/** What the buyer's own pages may show: no token, no payment id, no phone. */
export function buyerView(o) {
  return {
    id: o.id, orderRef: o.orderRef, status: o.status, subtotal: o.subtotal, total: o.total, shipping: o.shipping,
    includesCard: o.includesCard,
    lines: o.lines.map(({ productName, label, unitPrice, qty }) => ({ productName, label, unitPrice, qty })),
    contact: { firstName: o.firstName, familyName: o.familyName, street: o.street, postcode: o.postcode, city: o.city, email: o.email, country: o.country },
  };
}

export async function getOrderForBuyer(db, id, token) {
  if (typeof token !== 'string' || !TOKEN_RE.test(token)) return null;
  const o = await getOrder(db, id);
  if (!o || !timingSafeEqual(Buffer.from(o.token, 'hex'), Buffer.from(token, 'hex'))) return null;
  return o;
}

export async function listStalePending(db, limit = 100) {
  const r = await db.query(`
    SELECT id, stripe_payment_intent AS "paymentIntentId" FROM shop_orders
     WHERE status = 'pending' AND expires_at <= NOW() ORDER BY expires_at LIMIT $1`, [limit]);
  return r.rows;
}

// ── Admin ─────────────────────────────────────────────────────────────────

const FILTER_SQL = {
  to_ship: `o.status = 'paid' AND o.fulfilment_status = 'to_process'`,
  shipped: `o.status = 'paid' AND o.fulfilment_status = 'shipped'`,
  pending: `o.status = 'pending'`,
  expired: `o.status = 'expired'`,
  cancelled: `o.status = 'cancelled'`,
};

export async function adminListOrders(db, { filter } = {}) {
  const where = FILTER_SQL[filter] ? `WHERE ${FILTER_SQL[filter]}` : '';
  const r = await db.query(`SELECT ${ORDER_COLUMNS} FROM shop_orders o ${where} ORDER BY o.created_at DESC LIMIT 500`);
  return (await withLines(db, r.rows)).map(({ token, ...o }) => o);
}

export async function setOrderShipped(db, id, shipped) {
  const r = await db.query(`
    UPDATE shop_orders
       SET fulfilment_status = $2, shipped_at = CASE WHEN $2 = 'shipped' THEN NOW() ELSE NULL END, updated_at = NOW()
     WHERE id = $1 AND status = 'paid'
     RETURNING id, order_ref AS "orderRef", fulfilment_status AS "fulfilmentStatus", shipped_at AS "shippedAt"`,
    [id, shipped ? 'shipped' : 'to_process']);
  if (r.rowCount) return { status: 'ok', order: r.rows[0] };
  const exists = await db.query('SELECT 1 FROM shop_orders WHERE id = $1', [id]);
  return exists.rowCount ? { status: 'not_paid' } : { status: 'not_found' };
}

export async function countOrdersToShip(db) {
  const r = await db.query(`SELECT COUNT(*)::int AS n FROM shop_orders WHERE status = 'paid' AND fulfilment_status = 'to_process'`);
  return r.rows[0].n;
}

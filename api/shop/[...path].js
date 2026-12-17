import { createHash, timingSafeEqual } from 'crypto';
import { getPool, initDB, requireAdmin, shopTablesReady } from '../db.js';
import { applyCors, authenticate } from '../middleware.js';
import {
  listProducts, getProductBySlug, adminListProducts, createProduct, updateProduct,
  archiveProduct, reorderProducts, createVariant, updateVariant, deleteOrDeactivateVariant,
  adjustStock, listStockMoves, listMainEvents, listMainStories, getMainStory,
  validateProductInput, validateVariantInput, validateStockAdjustment, notifyMain,
  PRODUCT_GROUPS,
} from '../_lib/shop.js';
import {
  validateCheckoutInput, adminListOrders, setOrderShipped, ORDER_FILTERS, getOrderForBuyer, buyerView,
} from '../_lib/shopOrders.js';
import { startCheckout, confirmOrder, cancelOrder, expireStaleOrders } from '../_lib/shopCheckout.js';
import {
  validateSkiRequest, createSkiRequest, listSkiRequests, setSkiRequestHandled, sendSkiRequestMails,
} from '../_lib/skiRequests.js';

/*
 * Shop API for the main site. Public reads (no token) and admin writes under
 * /api/shop/admin/*. Responses are { success: true, data } or
 * { success: false, error }.
 */

const ok = (res, data) => res.status(200).json({ success: true, data });
const fail = (res, status, error) => res.status(status).json({ success: false, error });
const notFound = (res) => fail(res, 404, 'not_found');

async function rawBuffer(readable) {
  const chunks = [];
  for await (const chunk of readable) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

/** Fire and forget: notifyMain never throws, the catch is a belt for the unexpected. */
function refreshMain(paths) {
  notifyMain(paths).catch(() => {});
}

// ── Checkout (public, never cached) ───────────────────────────────────────

const CHECKOUT_STATUS = { ski_not_sold: 400, unavailable: 409, too_many_pending: 409, invalid_total: 400, invalid_contact: 400, payment_unavailable: 502 };

const digest = (s) => createHash('sha256').update(s).digest();
let warnedNoMainSecret = false;

/**
 * Only the main site may start checkouts (each one holds stock for 30 minutes):
 * it sends MAIN_REVALIDATE_SECRET in x-main-site-secret. Unset (local/dev):
 * any caller, with a one-time warning.
 */
function fromMainSite(req) {
  const secret = process.env.MAIN_REVALIDATE_SECRET;
  if (!secret) {
    if (!warnedNoMainSecret) {
      warnedNoMainSecret = true;
      console.warn('[shop] MAIN_REVALIDATE_SECRET is not set: checkouts are accepted from any caller (local/dev only)');
    }
    return true;
  }
  const given = req.headers?.['x-main-site-secret'];
  if (typeof given !== 'string' || !given) return false;
  return timingSafeEqual(digest(given), digest(secret));
}

async function handleCheckout(req, res, segments, method, query) {
  res.setHeader('Cache-Control', 'no-store');
  const db = getPool();

  if (segments.length === 1 && segments[0] === 'checkout' && method === 'POST') {
    if (!fromMainSite(req)) return fail(res, 403, 'forbidden');
    const v = validateCheckoutInput(req.body);
    if (!v.ok) return res.status(400).json({ success: false, error: v.error, ...(v.fields ? { fields: v.fields } : {}) });
    // Signed-in members get the order on their account; a bad token just means guest.
    let decoded = null;
    try { decoded = authenticate(req); } catch { decoded = null; }
    const userId = decoded ? (decoded.userId || decoded.sub || null) : null;
    const r = await startCheckout(db, v.value, userId);
    if (r.status === 'ok') return ok(res, r.data);
    return res.status(CHECKOUT_STATUS[r.status] || 500)
      .json({ success: false, error: r.status, ...(r.variantIds ? { variantIds: r.variantIds } : {}), ...(r.fields ? { fields: r.fields } : {}) });
  }

  // POST /api/shop/ski-requests: the /ski-request form, through the main site (which rate-limits it).
  if (segments.length === 1 && segments[0] === 'ski-requests' && method === 'POST') {
    if (!fromMainSite(req)) return fail(res, 403, 'forbidden');
    const v = validateSkiRequest(req.body);
    if (!v.ok) return res.status(400).json({ success: false, error: 'invalid_request', fields: v.fields });
    const r = await createSkiRequest(db, v.value);
    if (r.status === 'unknown_ski') return res.status(400).json({ success: false, error: 'invalid_request', fields: ['ski'] });
    sendSkiRequestMails(r.request).catch(e => console.error('[ski-request] mails failed:', e.message));
    return ok(res, { id: r.request.id });
  }

  if (segments[0] === 'orders' && segments.length === 3 && segments[2] === 'confirm' && method === 'POST') {
    const view = await confirmOrder(db, segments[1], req.body?.token);
    return view ? ok(res, view) : notFound(res);
  }

  // The buyer went back to edit: release the hold now (paid orders stay paid).
  if (segments[0] === 'orders' && segments.length === 3 && segments[2] === 'cancel' && method === 'POST') {
    const view = await cancelOrder(db, segments[1], req.body?.token);
    return view ? ok(res, view) : notFound(res);
  }

  if (segments[0] === 'orders' && segments.length === 2 && method === 'GET') {
    const o = await getOrderForBuyer(db, segments[1], query.get('t'));
    return o ? ok(res, buyerView(o)) : notFound(res);
  }

  return notFound(res);
}

// ── Public ────────────────────────────────────────────────────────────────

async function handlePublic(req, res, segments, method, query) {
  if (method !== 'GET') return notFound(res);
  const db = getPool();
  const [resource, slug] = segments;
  let data;

  if (resource === 'products' && segments.length === 1) {
    const grp = query.get('grp') || undefined;
    if (grp !== undefined && !PRODUCT_GROUPS.includes(grp)) return fail(res, 400, 'invalid_group');
    data = await listProducts(db, { grp });
  } else if (resource === 'products' && segments.length === 2) {
    data = await getProductBySlug(db, slug);
    if (!data) return notFound(res);
  } else if (resource === 'events' && segments.length === 1) {
    data = await listMainEvents(db);
  } else if (resource === 'journal' && segments.length === 1) {
    data = await listMainStories(db);
  } else if (resource === 'journal' && segments.length === 2) {
    data = await getMainStory(db, slug);
    if (!data) return notFound(res);
  } else {
    return notFound(res);
  }
  res.setHeader('Cache-Control', 'public, max-age=30');
  return ok(res, data);
}

// ── Admin ─────────────────────────────────────────────────────────────────

async function handleAdmin(req, res, segments, method, decoded) {
  await requireAdmin(decoded);
  const db = getPool();
  const adminId = decoded.userId || decoded.sub;
  const [resource, id, sub] = segments;
  const body = req.body;

  if (resource === 'products') {
    if (segments.length === 1 && method === 'GET') {
      const q = new URLSearchParams(req.url.split('?')[1] || '');
      return ok(res, await adminListProducts(db, { includeArchived: q.get('includeArchived') === '1' }));
    }

    if (segments.length === 1 && method === 'POST') {
      const v = validateProductInput(body);
      if (!v.ok) return fail(res, 400, v.error);
      const created = await createProduct(db, v.value);
      refreshMain();
      return ok(res, created);
    }

    // Registered before /:id so "order" is not read as a product id.
    if (segments.length === 2 && id === 'order' && method === 'PUT') {
      const { grp, ids } = body || {};
      if (!PRODUCT_GROUPS.includes(grp)) return fail(res, 400, 'invalid_group');
      if (!(await reorderProducts(db, grp, ids))) return fail(res, 400, 'invalid_order');
      refreshMain();
      return ok(res, { grp, ids });
    }

    if (segments.length === 2 && method === 'GET') {
      const product = (await adminListProducts(db)).find(p => p.id === id);
      return product ? ok(res, product) : notFound(res);
    }

    if (segments.length === 2 && method === 'PUT') {
      const v = validateProductInput(body);
      if (!v.ok) return fail(res, 400, v.error);
      const updated = await updateProduct(db, id, v.value);
      if (!updated) return notFound(res);
      refreshMain();
      return ok(res, updated);
    }

    if (segments.length === 2 && method === 'DELETE') {
      if (!(await archiveProduct(db, id))) return notFound(res);
      refreshMain();
      return ok(res, { id, archived: true });
    }

    if (segments.length === 3 && sub === 'variants' && method === 'POST') {
      const v = validateVariantInput(body);
      if (!v.ok) return fail(res, 400, v.error);
      let created;
      try { created = await createVariant(db, id, v.value); }
      catch (e) {
        if (e.code === '23503') return notFound(res);   // no such product
        throw e;
      }
      refreshMain();
      return ok(res, created);
    }
  }

  if (resource === 'variants') {
    if (segments.length === 2 && method === 'PUT') {
      const v = validateVariantInput(body);
      if (!v.ok) return fail(res, 400, v.error);
      const updated = await updateVariant(db, id, v.value);
      if (!updated) return notFound(res);
      refreshMain();
      return ok(res, updated);
    }

    if (segments.length === 2 && method === 'DELETE') {
      const result = await deleteOrDeactivateVariant(db, id);
      if (!result) return notFound(res);
      refreshMain();
      return ok(res, { result });
    }

    if (segments.length === 3 && sub === 'stock' && method === 'POST') {
      const v = validateStockAdjustment(body);
      if (!v.ok) return fail(res, 400, v.error);
      const r = await adjustStock(db, id, v.value.delta, v.value.reason, adminId);
      if (r.status === 'not_found') return notFound(res);
      if (r.status === 'below_zero') return fail(res, 409, 'below_zero');
      refreshMain();
      return ok(res, { stock: r.stock });
    }

    if (segments.length === 3 && sub === 'moves' && method === 'GET') {
      return ok(res, await listStockMoves(db, id));
    }
  }

  if (resource === 'ski-requests') {
    if (segments.length === 1 && method === 'GET') return ok(res, await listSkiRequests(db));
    if (segments.length === 2 && method === 'PUT') {
      if (typeof body?.handled !== 'boolean') return fail(res, 400, 'invalid_handled');
      const r = await setSkiRequestHandled(db, id, body.handled);
      return r ? ok(res, r) : notFound(res);
    }
  }

  if (resource === 'orders') {
    if (segments.length === 1 && method === 'GET') {
      const q = new URLSearchParams(req.url.split('?')[1] || '');
      const filter = q.get('filter') || undefined;
      if (filter !== undefined && !ORDER_FILTERS.includes(filter)) return fail(res, 400, 'invalid_filter');
      // Clear out holds that ran out, so the list shows the truth.
      await expireStaleOrders(db).catch(e => console.error('[shop] sweep on admin list failed:', e.message));
      return ok(res, await adminListOrders(db, { filter }));
    }
    if (segments.length === 3 && sub === 'ship' && method === 'POST') {
      const r = await setOrderShipped(db, id, req.body?.shipped !== false);
      if (r.status === 'not_found') return notFound(res);
      if (r.status === 'not_paid') return fail(res, 409, 'not_paid');
      return ok(res, r.order);
    }
  }

  return notFound(res);
}

// ── Entry point ───────────────────────────────────────────────────────────

export default async function handler(req, res) {
  if (applyCors(req, res)) return;

  try { await initDB(); } catch (e) {
    console.error('[shop] DB init failed:', e.message);
    return fail(res, 500, 'internal_error');
  }
  // initDB could not create the shop tables (logged there); the club keeps running.
  if (!shopTablesReady()) return fail(res, 503, 'shop_unavailable');

  const method = req.method;
  const [pathPart, queryPart = ''] = req.url.split('?');
  const fullPath = pathPart.replace(/^\/api\/shop\/?/, '').replace(/\/$/, '');
  const query = new URLSearchParams(queryPart);

  if (!req.body && method !== 'GET') {
    try {
      const buf = await rawBuffer(req);
      req.body = JSON.parse(buf.toString());
    } catch {
      req.body = {};
    }
  }

  try {
    let segments;
    try { segments = fullPath.split('/').filter(Boolean).map(decodeURIComponent); }
    catch { return fail(res, 400, 'invalid_path'); }
    if (segments[0] === 'checkout' || segments[0] === 'orders' || segments[0] === 'ski-requests') return await handleCheckout(req, res, segments, method, query);
    if (segments[0] !== 'admin') return await handlePublic(req, res, segments, method, query);

    let decoded;
    try { decoded = authenticate(req); } catch (e) {
      return fail(res, 401, 'unauthorized');
    }
    if (!decoded) return fail(res, 401, 'unauthorized');
    try {
      return await handleAdmin(req, res, segments.slice(1), method, decoded);
    } catch (err) {
      if (err?.message === 'FORBIDDEN') {
        console.warn(`[shop] refused admin call ${method} ${fullPath} for ${decoded.userId || decoded.sub}`);
        return fail(res, 403, 'forbidden');
      }
      throw err;
    }
  } catch (err) {
    // A unique violation (slug, SKU, variant combination) is a conflict, not a fault.
    if (err?.code === '23505') return fail(res, 409, 'conflict');
    console.error(`[shop] error on ${method} ${fullPath}:`, err);
    return fail(res, 500, 'internal_error');
  }
}

import { getPool, shopTablesReady } from '../db.js';
import { notifyMain } from './shop.js';
import { stripePayments } from './shopPayments.js';
import { sendShopOrderMails } from './shopOrderMail.js';
import {
  createPendingOrder, attachPayment, releaseOrder, fulfilShopOrder, getOrder, getOrderForBuyer,
  buyerView, listStalePending,
} from './shopOrders.js';

/*
 * The checkout's moving parts in one place: order + stock hold, Stripe, the
 * paid transition (from the buyer's confirm call, the webhook or the sweep —
 * all idempotent), mails and the main-site refresh.
 */

const refreshMain = () => { notifyMain(['/']).catch(() => {}); };

/** At most this many expired holds are cleared inside a buyer's request (each may be a Stripe call). */
export const CHECKOUT_SWEEP_LIMIT = 5;

export async function startCheckout(pool, { lines, contact }, userId, payments = stripePayments) {
  await expireStaleOrders(pool, payments, { limit: CHECKOUT_SWEEP_LIMIT })
    .catch(e => console.error('[shop] sweep before checkout failed:', e.message));
  const r = await createPendingOrder(pool, { lines, contact, userId });
  if (r.status !== 'ok') return r;
  const { order } = r;
  try {
    const p = await payments.create(order);
    await attachPayment(pool, order.id, p.id);
    refreshMain();   // stock went down
    return {
      status: 'ok',
      data: { orderId: order.id, orderRef: order.orderRef, token: order.token,
        subtotal: order.subtotal, shipping: order.shipping, total: order.total,
        clientSecret: p.clientSecret, stripeAccount: p.stripeAccount },
    };
  } catch (e) {
    console.error(`[shop] payment could not start for ${order.orderRef}:`, e.message);
    await releaseOrder(pool, order.id, 'cancelled');
    return { status: 'payment_unavailable' };
  }
}

/**
 * Paid transition + its side effects, only when the order newly became paid.
 * Once the paid state is committed nothing may throw: a failed mail or refresh
 * is logged as an alert (the order is paid either way, and the admin lists it).
 */
export async function markPaid(pool, orderId, paymentIntentId) {
  const f = await fulfilShopOrder(pool, orderId, paymentIntentId);
  if (f.status === 'paid') {
    try {
      const o = await getOrder(pool, orderId);
      if (o) sendShopOrderMails(o);
      refreshMain();
    } catch (e) {
      console.error(`[shop] ALERT paid order ${orderId} mails/refresh failed:`, e.message);
    }
  }
  return f;
}

/**
 * The buyer's done page: asks Stripe when the order is not paid yet. When Stripe
 * cannot be asked the order is answered as it stands (pending: the page keeps
 * waiting, the webhook or the sweep settles it).
 */
export async function confirmOrder(pool, id, token, payments = stripePayments) {
  const o = await getOrderForBuyer(pool, id, token);
  if (!o) return null;
  if (o.status !== 'paid' && o.paymentIntentId) {
    let status;
    try { status = await payments.status(o.paymentIntentId); }
    catch (e) {
      console.error(`[shop] could not ask Stripe about ${o.paymentIntentId} for ${o.orderRef}:`, e.message);
      return buyerView(o);
    }
    if (status === 'succeeded') await markPaid(pool, o.id, o.paymentIntentId);
  }
  return buyerView(await getOrder(pool, id));
}

/**
 * The buyer went back to edit (or changed the bag): cancel the unpaid order and
 * give its stock back now instead of after the 30-minute hold. A payment that
 * already succeeded makes the order paid instead; when Stripe cannot be asked,
 * the order stays pending (the sweep retries). Null when id/token do not match.
 */
export async function cancelOrder(pool, id, token, payments = stripePayments) {
  const o = await getOrderForBuyer(pool, id, token);
  if (!o) return null;
  if (o.status === 'pending') {
    let outcome = 'none';
    if (o.paymentIntentId) {
      try { outcome = await payments.cancel(o.paymentIntentId); }
      catch (e) {
        console.error(`[shop] could not cancel payment ${o.paymentIntentId} for ${o.orderRef}; keeping the hold:`, e.message);
        return buyerView(o);
      }
    }
    if (outcome === 'succeeded') await markPaid(pool, o.id, o.paymentIntentId);
    else if (await releaseOrder(pool, o.id, 'cancelled')) refreshMain();   // stock went up
  }
  return buyerView(await getOrder(pool, id));
}

/** Webhook: payment_intent.succeeded. False when the payment is not a shop order. */
export async function onPaymentSucceeded(pool, pi) {
  const id = pi?.metadata?.shopOrderId;
  if (!id) return false;
  await markPaid(pool, id, pi.id);
  return true;
}

/**
 * Gives back the stock of holds that ran out; pays the ones Stripe says were paid.
 * At most `limit` orders per run, oldest first. One order that fails (Stripe or
 * the database) is counted as skipped and kept for the next run; the rest go on.
 */
export async function expireStaleOrders(pool, payments = stripePayments, { limit = 100 } = {}) {
  const out = { released: 0, paid: 0, skipped: 0 };
  for (const o of await listStalePending(pool, limit)) {
    try {
      let outcome = 'none';
      if (o.paymentIntentId) {
        try { outcome = await payments.cancel(o.paymentIntentId); }
        catch (e) {
          console.error(`[shop] could not cancel payment ${o.paymentIntentId}; keeping the hold:`, e.message);
          out.skipped++;
          continue;
        }
      }
      if (outcome === 'succeeded') {
        if ((await markPaid(pool, o.id, o.paymentIntentId)).status === 'paid') out.paid++;
      } else if (await releaseOrder(pool, o.id, 'expired')) {
        out.released++;
      }
    } catch (e) {
      console.error(`[shop] could not settle expired order ${o.id}; keeping it for the next sweep:`, e.message);
      out.skipped++;
    }
  }
  if (out.released) refreshMain();
  return out;
}

/** For server.js's timer: quiet until the shop tables exist; never throws. */
export async function sweepIfReady() {
  if (!shopTablesReady()) return;
  try {
    const r = await expireStaleOrders(getPool());
    if (r.skipped) console.error(`[shop] ALERT sweep skipped ${r.skipped} expired order(s); they stay held until a sweep succeeds:`, JSON.stringify(r));
    else if (r.released || r.paid) console.log('[shop] sweep:', JSON.stringify(r));
  } catch (e) {
    console.error('[shop] sweep failed:', e.message);
  }
}

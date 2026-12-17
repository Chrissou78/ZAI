import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { testDatabaseUrl } from './testDb.js';

vi.mock('../../api/_lib/shopOrderMail.js', () => ({ sendShopOrderMails: vi.fn() }));
// The default payments (only sweepIfReady uses them here): never the real Stripe.
const defaultPay = vi.hoisted(() => ({ create: vi.fn(), status: vi.fn(), cancel: vi.fn() }));
vi.mock('../../api/_lib/shopPayments.js', () => ({ stripePayments: defaultPay }));

const url = testDatabaseUrl();
if (url) process.env.DATABASE_URL = url;

const { getPool, initDB } = await import('../../api/db.js');
const { createProduct, createVariant } = await import('../../api/_lib/shop.js');
const { getOrder, releaseOrder } = await import('../../api/_lib/shopOrders.js');
const {
  startCheckout, confirmOrder, cancelOrder, onPaymentSucceeded, expireStaleOrders, markPaid, sweepIfReady, CHECKOUT_SWEEP_LIMIT,
} = await import('../../api/_lib/shopCheckout.js');
const { sendShopOrderMails } = await import('../../api/_lib/shopOrderMail.js');

const contact = { email: 'b@example.ch', firstName: 'Anna', familyName: 'Muster', street: 'Weg 1', postcode: '3000', city: 'Bern', phone: '079' };

function fakePayments(over = {}) {
  return {
    create: vi.fn(async (o) => ({ id: `pi_${o.orderRef}`, clientSecret: `secret_${o.orderRef}`, stripeAccount: null })),
    status: vi.fn(async () => 'requires_payment_method'),
    cancel: vi.fn(async () => 'cancelled'),
    ...over,
  };
}

describe.skipIf(!url)('checkout orchestration', () => {
  let db; let v;
  beforeAll(async () => { await initDB(); db = getPool(); }, 60_000);
  beforeEach(async () => {
    vi.mocked(sendShopOrderMails).mockClear();
    for (const t of ['shop_order_lines', 'shop_orders', 'shop_stock_moves', 'shop_variants', 'shop_products']) await db.query(`DELETE FROM ${t}`);
    const p = await createProduct(db, { slug: 'c', grp: 'acc', name: 'C', status: 'live', priceChf: 500 });
    v = await createVariant(db, p.id, { sku: 'C-1', label: '—' });
    await db.query('UPDATE shop_variants SET stock = 2 WHERE id = $1', [v.id]);
  });
  afterAll(async () => {
    if (db) {
      for (const t of ['shop_order_lines', 'shop_orders', 'shop_stock_moves', 'shop_variants', 'shop_products']) await db.query(`DELETE FROM ${t}`);
      await db.end();
    }
  });
  const stock = async () => (await db.query('SELECT stock FROM shop_variants WHERE id = $1', [v.id])).rows[0].stock;
  const start = (payments, userId = null) => startCheckout(db, { lines: [{ variantId: v.id, qty: 1 }], contact }, userId, payments);

  it('creates the order and its payment, and returns what the page needs', async () => {
    const pay = fakePayments();
    const r = await start(pay, 'member-1');
    expect(r.status).toBe('ok');
    expect(r.data).toMatchObject({ orderRef: expect.stringMatching(/^ZAI-M/), total: 500, clientSecret: expect.stringMatching(/^secret_/), stripeAccount: null });
    expect(r.data).toMatchObject({ subtotal: expect.any(Number), shipping: expect.any(Number) });
    expect(pay.create).toHaveBeenCalledWith(expect.objectContaining({ id: r.data.orderId, total: 500, email: 'b@example.ch' }));
    const sent = pay.create.mock.calls[0][0];
    expect(sent.total).toBe(sent.subtotal + sent.shipping);
    const o = await getOrder(db, r.data.orderId);
    expect(o).toMatchObject({ status: 'pending', userId: 'member-1', paymentIntentId: expect.stringMatching(/^pi_/) });
  });

  it('gives the stock back and cancels the order when Stripe fails', async () => {
    const pay = fakePayments({ create: vi.fn(async () => { throw new Error('stripe down'); }) });
    expect(await start(pay)).toEqual({ status: 'payment_unavailable' });
    expect(await stock()).toBe(2);
    expect((await db.query(`SELECT status FROM shop_orders`)).rows).toEqual([{ status: 'cancelled' }]);
  });

  it('passes refusals through without calling Stripe', async () => {
    await db.query('UPDATE shop_variants SET stock = 0 WHERE id = $1', [v.id]);
    const pay = fakePayments();
    expect(await start(pay)).toEqual({ status: 'unavailable', variantIds: [v.id] });
    expect(pay.create).not.toHaveBeenCalled();
  });

  it('confirm: marks paid when Stripe says succeeded, mails once, and needs the token', async () => {
    const pay = fakePayments({ status: vi.fn(async () => 'succeeded') });
    const r = await start(pay);
    expect(await confirmOrder(db, r.data.orderId, 'f'.repeat(64), pay)).toBeNull();
    const view = await confirmOrder(db, r.data.orderId, r.data.token, pay);
    expect(view.status).toBe('paid');
    expect(view).not.toHaveProperty('token');
    await confirmOrder(db, r.data.orderId, r.data.token, pay);
    expect(sendShopOrderMails).toHaveBeenCalledTimes(1);
    expect(vi.mocked(sendShopOrderMails).mock.calls[0][0]).toMatchObject({ id: r.data.orderId, status: 'paid' });
  });

  it('confirm: leaves a pending order pending while Stripe has no payment yet', async () => {
    const pay = fakePayments();
    const r = await start(pay);
    expect((await confirmOrder(db, r.data.orderId, r.data.token, pay)).status).toBe('pending');
    expect(sendShopOrderMails).not.toHaveBeenCalled();
  });

  it('webhook: fulfils a shop payment once and ignores other payments', async () => {
    const r = await start(fakePayments());
    const pi = { id: 'pi_x', metadata: { shopOrderId: r.data.orderId } };
    expect(await onPaymentSucceeded(db, pi)).toBe(true);
    expect(await onPaymentSucceeded(db, pi)).toBe(true);
    expect(sendShopOrderMails).toHaveBeenCalledTimes(1);
    expect((await getOrder(db, r.data.orderId)).paymentIntentId).toBe('pi_x');
    expect(await onPaymentSucceeded(db, { id: 'pi_y', metadata: { redemptionId: 'r' } })).toBe(false);
  });

  it('sweep: releases expired holds after cancelling the payment', async () => {
    const pay = fakePayments();
    const r = await start(pay);
    await db.query(`UPDATE shop_orders SET expires_at = NOW() - INTERVAL '1 minute'`);
    expect(await expireStaleOrders(db, pay)).toEqual({ released: 1, paid: 0, skipped: 0 });
    expect(pay.cancel).toHaveBeenCalledWith(`pi_${r.data.orderRef}`);
    expect(await stock()).toBe(2);
    expect((await getOrder(db, r.data.orderId)).status).toBe('expired');
  });

  it('sweep: fulfils instead when Stripe says the payment already succeeded', async () => {
    const pay = fakePayments({ cancel: vi.fn(async () => 'succeeded') });
    const r = await start(pay);
    await db.query(`UPDATE shop_orders SET expires_at = NOW() - INTERVAL '1 minute'`);
    expect(await expireStaleOrders(db, pay)).toEqual({ released: 0, paid: 1, skipped: 0 });
    expect((await getOrder(db, r.data.orderId)).status).toBe('paid');
    expect(await stock()).toBe(1);
    expect(sendShopOrderMails).toHaveBeenCalledTimes(1);
  });

  it('sweep: keeps the hold when Stripe cannot be asked, to retry next time', async () => {
    const pay = fakePayments({ cancel: vi.fn(async () => { throw new Error('timeout'); }) });
    const r = await start(pay);
    await db.query(`UPDATE shop_orders SET expires_at = NOW() - INTERVAL '1 minute'`);
    expect(await expireStaleOrders(db, pay)).toEqual({ released: 0, paid: 0, skipped: 1 });
    expect((await getOrder(db, r.data.orderId)).status).toBe('pending');
  });

  it('cancel: cancels the payment, gives the stock back and marks the order cancelled', async () => {
    const pay = fakePayments();
    const r = await start(pay);
    expect(await stock()).toBe(1);
    const view = await cancelOrder(db, r.data.orderId, r.data.token, pay);
    expect(view).toMatchObject({ id: r.data.orderId, status: 'cancelled' });
    expect(view).not.toHaveProperty('token');
    expect(pay.cancel).toHaveBeenCalledWith(`pi_${r.data.orderRef}`);
    expect(await stock()).toBe(2);
    expect((await getOrder(db, r.data.orderId)).status).toBe('cancelled');
  });

  it('cancel: needs the right token', async () => {
    const pay = fakePayments();
    const r = await start(pay);
    expect(await cancelOrder(db, r.data.orderId, 'f'.repeat(64), pay)).toBeNull();
    expect(await cancelOrder(db, r.data.orderId, undefined, pay)).toBeNull();
    expect(pay.cancel).not.toHaveBeenCalled();
    expect(await stock()).toBe(1);
    expect((await getOrder(db, r.data.orderId)).status).toBe('pending');
  });

  it('cancel: an order Stripe says was already paid becomes paid and keeps its stock', async () => {
    const pay = fakePayments({ cancel: vi.fn(async () => 'succeeded') });
    const r = await start(pay);
    expect((await cancelOrder(db, r.data.orderId, r.data.token, pay)).status).toBe('paid');
    expect(await stock()).toBe(1);
    expect(sendShopOrderMails).toHaveBeenCalledTimes(1);
  });

  it('cancel: keeps the order pending when Stripe cannot be asked', async () => {
    const pay = fakePayments({ cancel: vi.fn(async () => { throw new Error('timeout'); }) });
    const r = await start(pay);
    expect((await cancelOrder(db, r.data.orderId, r.data.token, pay)).status).toBe('pending');
    expect(await stock()).toBe(1);
  });

  it('cancel: leaves a paid order as it is', async () => {
    const pay = fakePayments();
    const r = await start(pay);
    await onPaymentSucceeded(db, { id: `pi_${r.data.orderRef}`, metadata: { shopOrderId: r.data.orderId } });
    expect((await cancelOrder(db, r.data.orderId, r.data.token, pay)).status).toBe('paid');
    expect(pay.cancel).not.toHaveBeenCalled();
    expect(await stock()).toBe(1);
  });

  it('confirm: answers the order as pending when Stripe cannot be asked', async () => {
    const pay = fakePayments({ status: vi.fn(async () => { throw new Error('stripe timeout'); }) });
    const r = await start(pay);
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const view = await confirmOrder(db, r.data.orderId, r.data.token, pay);
    err.mockRestore();
    expect(view).toMatchObject({ id: r.data.orderId, status: 'pending' });
    expect(view).not.toHaveProperty('token');
    expect(sendShopOrderMails).not.toHaveBeenCalled();
  });

  it('markPaid: a failure after the paid commit is logged, never thrown', async () => {
    const r = await start(fakePayments());
    // Transactions work; the read after the commit (getOrder) fails.
    const broken = { connect: () => db.connect(), query: async () => { throw new Error('read failed'); } };
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const f = await markPaid(broken, r.data.orderId, 'pi_after');
    const logged = err.mock.calls.map(c => c.join(' '));
    err.mockRestore();
    expect(f).toMatchObject({ status: 'paid' });
    expect((await getOrder(db, r.data.orderId)).status).toBe('paid');
    expect(logged.some(l => l.includes(`[shop] ALERT paid order ${r.data.orderId} mails/refresh failed`))).toBe(true);
  });

  it('sweep: one order that fails does not stop the others', async () => {
    const pay = fakePayments();
    const a = await start(pay);
    const b = await start(pay);
    await db.query(`UPDATE shop_orders SET expires_at = NOW() - INTERVAL '2 minutes' WHERE id = $1`, [a.data.orderId]);
    await db.query(`UPDATE shop_orders SET expires_at = NOW() - INTERVAL '1 minute' WHERE id = $1`, [b.data.orderId]);
    // The database refuses to lock order A (A comes first: oldest hold).
    const pool = {
      query: (...args) => db.query(...args),
      connect: async () => {
        const c = await db.connect();
        return {
          query: (sql, params) => (/FOR UPDATE/.test(sql) && params?.[0] === a.data.orderId
            ? Promise.reject(new Error('db hiccup')) : c.query(sql, params)),
          release: () => c.release(),
        };
      },
    };
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await expireStaleOrders(pool, pay)).toEqual({ released: 1, paid: 0, skipped: 1 });
    err.mockRestore();
    expect((await getOrder(db, a.data.orderId)).status).toBe('pending');
    expect((await getOrder(db, b.data.orderId)).status).toBe('expired');
    expect(await stock()).toBe(1);
  });

  it('sweep: handles at most `limit` orders, oldest first', async () => {
    await db.query('UPDATE shop_variants SET stock = 10 WHERE id = $1', [v.id]);
    const pay = fakePayments();
    const ids = [];
    for (let i = 0; i < 3; i++) ids.push((await start(pay)).data.orderId);
    for (let i = 0; i < 3; i++) await db.query(`UPDATE shop_orders SET expires_at = NOW() - make_interval(mins => $2) WHERE id = $1`, [ids[i], 10 - i]);
    expect(await expireStaleOrders(db, pay, { limit: 2 })).toEqual({ released: 2, paid: 0, skipped: 0 });
    expect((await getOrder(db, ids[0])).status).toBe('expired');
    expect((await getOrder(db, ids[1])).status).toBe('expired');
    expect((await getOrder(db, ids[2])).status).toBe('pending');
  });

  it('checkout: the sweep inside a buyer request is small', async () => {
    expect(CHECKOUT_SWEEP_LIMIT).toBe(5);
    await db.query('UPDATE shop_variants SET stock = 10 WHERE id = $1', [v.id]);
    const pay = fakePayments();
    for (let i = 0; i < 7; i++) {
      await startCheckout(db, { lines: [{ variantId: v.id, qty: 1 }], contact: { ...contact, email: `s${i}@example.ch` } }, null, pay);
    }
    await db.query(`UPDATE shop_orders SET expires_at = NOW() - INTERVAL '1 minute'`);
    expect(pay.cancel).not.toHaveBeenCalled();
    expect((await start(pay)).status).toBe('ok');
    expect(pay.cancel).toHaveBeenCalledTimes(5);
    const left = (await db.query(`SELECT COUNT(*)::int AS n FROM shop_orders WHERE status = 'pending' AND expires_at <= NOW()`)).rows[0].n;
    expect(left).toBe(2);
  });

  it('sweepIfReady: logs an ALERT line when orders were skipped', async () => {
    await start(fakePayments());
    await db.query(`UPDATE shop_orders SET expires_at = NOW() - INTERVAL '1 minute'`);
    defaultPay.cancel.mockReset().mockRejectedValue(new Error('stripe down'));
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    await sweepIfReady();
    const logged = err.mock.calls.map(c => c.join(' '));
    err.mockRestore();
    expect(logged.some(l => l.startsWith('[shop] ALERT sweep skipped 1 expired order'))).toBe(true);
  });

  it('a payment that lands after the hold was released still becomes paid', async () => {
    const r = await start(fakePayments());
    await releaseOrder(db, r.data.orderId, 'expired');
    await onPaymentSucceeded(db, { id: 'pi_late', metadata: { shopOrderId: r.data.orderId } });
    expect((await getOrder(db, r.data.orderId))).toMatchObject({ status: 'paid', stockConflict: false });
    expect(await stock()).toBe(1);
  });
});

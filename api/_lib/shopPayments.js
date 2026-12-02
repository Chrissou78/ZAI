import { getStripe, chargeContext, applyChargeRouting, onPaymentAccount } from './stripe.js';

/*
 * Stripe for main-site orders: the same account routing and fee as the club's
 * purchases (see stripe.js). Kept behind three small functions so the order
 * logic can be tested with a fake.
 */

const feePercent = () => parseFloat(process.env.PLATFORM_FEE_PERCENT || '5');

export const stripePayments = {
  /** A PaymentIntent for the order's total; idempotent per order. */
  async create(order) {
    const stripe = await getStripe();
    const amount = Math.round(order.total * 100);
    const cfg = {
      amount,
      currency: 'chf',
      // Card, Apple Pay, Google Pay; nothing that leaves the page (as on the club).
      automatic_payment_methods: { enabled: true, allow_redirects: 'never' },
      receipt_email: order.email,
      description: `zai order ${order.orderRef}`,
      metadata: { shopOrderId: order.id, orderRef: order.orderRef },
    };
    applyChargeRouting(cfg, amount, feePercent());
    const ctx = chargeContext();
    const pi = await stripe.paymentIntents.create(cfg, { ...(ctx || {}), idempotencyKey: `shop-order-${order.id}` });
    return { id: pi.id, clientSecret: pi.client_secret, stripeAccount: ctx?.stripeAccount || null };
  },

  async status(paymentIntentId) {
    const stripe = await getStripe();
    const pi = await onPaymentAccount(o => stripe.paymentIntents.retrieve(paymentIntentId, {}, o));
    return pi.status;
  },

  /**
   * Cancels an unpaid PaymentIntent so it can no longer be paid. Answers
   * 'succeeded' when it was paid in the meantime; 'gone' when Stripe does not
   * know it. Anything else (processing, network) throws, and the caller retries later.
   */
  async cancel(paymentIntentId) {
    const stripe = await getStripe();
    try {
      await onPaymentAccount(o => stripe.paymentIntents.cancel(paymentIntentId, {}, o));
      return 'cancelled';
    } catch (e) {
      if (e?.code === 'resource_missing') return 'gone';
      if (e?.code !== 'payment_intent_unexpected_state') throw e;
      const pi = await onPaymentAccount(o => stripe.paymentIntents.retrieve(paymentIntentId, {}, o));
      if (pi.status === 'succeeded') return 'succeeded';
      if (pi.status === 'canceled') return 'cancelled';
      throw e;
    }
  },
};

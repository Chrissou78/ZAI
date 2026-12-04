import { notifyMember, notifyOrder, SALES_COPY_TO } from './mailer.js';
import { clubUrl } from './clubUrl.js';

/*
 * Mails for a paid main-site order: a confirmation to the buyer and the order
 * to the zai team (same inbox and copy list as club sales). Fire and forget â€”
 * mail never decides whether an order is paid.
 *
 * Orders from CHF 500 ship with a physical Experience Card (o.includesCard):
 * the buyer is told it is in the parcel, the team is told to put it there.
 * Every buyer is pointed to the Experience Club; the main site itself has no
 * member features.
 */

const chf = (n) => `CHF ${Number(n || 0).toFixed(2)}`;
const variant = (label) => (label && label !== 'â€”' ? ` (${label})` : '');

export function sendShopOrderMails(o) {
  const lineRows = o.lines.map(l => [`${l.qty} Ã— ${l.productName}${variant(l.label)}`, chf(l.unitPrice * l.qty)]);
  const name = `${o.firstName} ${o.familyName}`;
  const address = [name, o.street, `${o.postcode} ${o.city}`, 'Switzerland'].join(', ');
  const card = o.includesCard === true;

  notifyMember({
    to: o.email,
    subject: `Your zai order ${o.orderRef}`,
    title: 'Thank you for your order',
    greeting: `Hello ${o.firstName},`,
    rows: [
      ['Order', o.orderRef], ...lineRows, ['Delivery', 'Free'], ['Total', chf(o.total)],
      ...(card ? [['Experience Card', 'Included in your parcel']] : []),
      ['Delivery address', address],
    ],
    footNote: 'We will let you know when your order ships. Questions: info@zai.ch. '
      + `Discover the zai Experience Club, members' deals, events and rewards: ${clubUrl()}`
      + (card ? '. Activate your Experience Card there when it arrives.' : ''),
  }).catch(() => {});

  notifyOrder({
    subject: `${o.stockConflict ? '[STOCK CONFLICT] ' : ''}${card ? '[+ CARD] ' : ''}New main-site order ${o.orderRef}`,
    cc: SALES_COPY_TO,
    title: o.stockConflict ? 'Paid order â€” stock conflict, check before shipping' : 'A main-site order was paid',
    rows: [
      ['Order', o.orderRef], ...lineRows, ['Total', chf(o.total)],
      ...(card ? [['Experience Card', 'Put an Experience Card in the parcel']] : []),
      ['Buyer', name], ['Email', o.email], ['Delivery address', address], ['Phone', o.phone],
      ['Stripe payment', o.paymentIntentId || 'â€”'],
    ],
  }).catch(() => {});
}

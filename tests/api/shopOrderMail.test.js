import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../api/_lib/mailer.js', () => ({
  notifyMember: vi.fn(async () => true),
  notifyOrder: vi.fn(async () => true),
  SALES_COPY_TO: [],
}));
const { notifyMember, notifyOrder } = await import('../../api/_lib/mailer.js');
const { sendShopOrderMails } = await import('../../api/_lib/shopOrderMail.js');

const chfOf = (n) => `CHF ${Number(n || 0).toFixed(2)}`;

const order = (over = {}) => ({
  orderRef: 'ZAI-M1001', email: 'anna@example.ch', firstName: 'Anna', familyName: 'Muster',
  street: 'Bahnhofstrasse 1', postcode: '8001', city: 'Zürich', phone: '079',
  country: 'CH', subtotal: 241, shipping: 9, total: 250,
  stockConflict: false, paymentIntentId: 'pi_1', includesCard: false,
  lines: [{ productName: 'zai Onza', label: '165 cm', unitPrice: 250, qty: 1 }],
  ...over,
});
const member = () => vi.mocked(notifyMember).mock.calls[0][0];
const team = () => vi.mocked(notifyOrder).mock.calls[0][0];

describe('sendShopOrderMails', () => {
  beforeEach(() => {
    vi.mocked(notifyMember).mockClear();
    vi.mocked(notifyOrder).mockClear();
    vi.stubEnv('PUBLIC_APP_URL', 'https://club.example/');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('points every buyer to the club, without card lines under CHF 500', () => {
    sendShopOrderMails(order());
    expect(member().footNote).toContain('Discover the zai Experience Club');
    expect(member().footNote).toContain('https://club.example');
    expect(member().footNote).not.toContain('https://club.example/');
    expect(member().footNote).not.toContain('Experience Card');
    expect(member().rows.map(r => r[0])).not.toContain('Experience Card');
    expect(team().subject).toBe('New main-site order ZAI-M1001');
    expect(team().rows.map(r => r[0])).not.toContain('Experience Card');
  });

  it('tells the buyer and the team about the card from CHF 500', () => {
    sendShopOrderMails(order({ total: 500, includesCard: true }));
    expect(member().rows).toContainEqual(['Experience Card', 'Included in your parcel']);
    expect(member().footNote).toContain('Activate your Experience Card there when it arrives.');
    expect(team().subject).toBe('[+ CARD] New main-site order ZAI-M1001');
    expect(team().rows).toContainEqual(['Experience Card', 'Put an Experience Card in the parcel']);
  });

  it('keeps the stock-conflict prefix first', () => {
    sendShopOrderMails(order({ total: 600, includesCard: true, stockConflict: true }));
    expect(team().subject).toBe('[STOCK CONFLICT] [+ CARD] New main-site order ZAI-M1001');
  });

  const row = (rows, name) => rows.find(r => r[0] === name)?.[1];

  it('shows the delivery fee and the country in the address', () => {
    sendShopOrderMails(order());
    expect(row(member().rows, 'Delivery')).toBe(chfOf(9));
    expect(row(member().rows, 'Delivery address')).toMatch(/8001 Zürich, Switzerland$/);
    expect(row(team().rows, 'Delivery')).toBe(chfOf(9));
  });

  it('says Free from the threshold and names the foreign country', () => {
    sendShopOrderMails(order({ country: 'DE', postcode: '10115', city: 'Berlin', subtotal: 600, shipping: 0, total: 600 }));
    expect(row(member().rows, 'Delivery')).toBe('Free');
    expect(row(member().rows, 'Delivery address')).toMatch(/10115 Berlin, Germany$/);
  });

  it('leaves out an empty postcode', () => {
    sendShopOrderMails(order({ country: 'HK', postcode: '', city: 'Hong Kong', shipping: 50, subtotal: 200, total: 250 }));
    expect(row(member().rows, 'Delivery address')).toMatch(/Bahnhofstrasse 1, Hong Kong, Hong Kong/);
  });

  it('tells buyers outside Switzerland that duties are theirs', () => {
    sendShopOrderMails(order({ country: 'US', postcode: '10001', city: 'New York' }));
    expect(member().footNote).toContain('Import duties and taxes are paid by the recipient.');
    vi.mocked(notifyMember).mockClear();
    sendShopOrderMails(order());
    expect(member().footNote).not.toContain('Import duties');
  });

  it('falls back to experience.zai.ch', () => {
    vi.stubEnv('PUBLIC_APP_URL', '');
    vi.stubEnv('VITE_APP_URL', '');
    sendShopOrderMails(order());
    expect(member().footNote).toContain('https://experience.zai.ch');
  });
});

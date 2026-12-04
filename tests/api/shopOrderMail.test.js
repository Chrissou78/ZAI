import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../api/_lib/mailer.js', () => ({
  notifyMember: vi.fn(async () => true),
  notifyOrder: vi.fn(async () => true),
  SALES_COPY_TO: [],
}));
const { notifyMember, notifyOrder } = await import('../../api/_lib/mailer.js');
const { sendShopOrderMails } = await import('../../api/_lib/shopOrderMail.js');

const order = (over = {}) => ({
  orderRef: 'ZAI-M1001', email: 'anna@example.ch', firstName: 'Anna', familyName: 'Muster',
  street: 'Bahnhofstrasse 1', postcode: '8001', city: 'ZÃ¼rich', phone: '079', total: 250,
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

  it('falls back to experience.zai.ch', () => {
    vi.stubEnv('PUBLIC_APP_URL', '');
    vi.stubEnv('VITE_APP_URL', '');
    sendShopOrderMails(order());
    expect(member().footNote).toContain('https://experience.zai.ch');
  });
});

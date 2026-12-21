import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { testDatabaseUrl } from './testDb.js';
import { getPool, initDB } from '../../api/db.js';
import {
  adjustStock, adminListProducts, archiveProduct, createProduct, createVariant,
  deleteOrDeactivateVariant, getMainStory, getProductBySlug, listMainEvents, listMainStories,
  listProducts, listStockMoves, reorderProducts, updateProduct, updateVariant,
  validateProductInput, validateStockAdjustment, validateVariantInput,
} from '../../api/_lib/shop.js';

const url = testDatabaseUrl();
if (url) process.env.DATABASE_URL = url;

afterAll(async () => { if (url) await getPool().end(); });

const base = (over = {}) => ({
  slug: 'alpha', grp: 'ski', name: 'Alpha', status: 'live', priceChf: 100, ...over,
});

async function product(over = {}, variants = []) {
  const p = await createProduct(getPool(), base(over));
  const vs = [];
  for (const [i, v] of variants.entries()) {
    const { stock = 0, ...rest } = v;
    const made = await createVariant(getPool(), p.id, {
      sku: `SKU-${p.slug}-${i}`.toUpperCase(), label: `v${i}`, position: i, ...rest,
    });
    // Fixture only: starting stock is set directly; real changes go through adjustStock.
    if (stock) await getPool().query('UPDATE shop_variants SET stock = $2 WHERE id = $1', [made.id, stock]);
    vs.push(made);
  }
  return { p, vs };
}

describe('validation', () => {
  it('accepts a minimal product and returns a cleaned value', () => {
    const r = validateProductInput(base());
    expect(r.ok).toBe(true);
    expect(r.value.slug).toBe('alpha');
    expect(r.value.priceChf).toBe(100);
  });
  it.each([
    [{ slug: 'Bad Slug' }], [{ slug: 'a'.repeat(81) }], [{ slug: '-x' }],
    [{ grp: 'boots' }], [{ status: 'gone' }], [{ name: '' }], [{ name: 'n'.repeat(121) }],
    [{ priceChf: -1 }], [{ priceChf: 1_000_001 }], [{ priceChf: 1.234 }], [{ priceChf: 'x' }],
    [{ body: 'text' }], [{ body: [1] }], [{ specs: [{ k: 'a' }] }], [{ extra: {} }],
    [{ techTable: [{ l: 1, w: [1, 2], r: ['a', 'b', 'c'], g: 1 }] }],
    [{ techTable: {} }], [{ card: [] }], [{ card: { name: 5 } }], [{ card: { isNew: 'yes' } }],
    [{ card: { img: 'http://x.ch/a.png' } }], [{ card: { img: 'javascript:x' } }],
    [{ name: 5 }], [{ name: { a: 1 } }], [{ slug: 5 }], [{ tagline: 5 }], [{ lead: {} }],
    [{ imageUrl: 5 }], [{ imageUrl: 'http://x.ch/a.png' }], [{ imageUrl: 'javascript:alert(1)' }],
    [{ strip: {} }], [{ strip: { a: 'b' } }], [{ strip: 'Waist' }], [{ strip: [1] }], [{ strip: [''] }],
    [{ strip: ['x'.repeat(201)] }], [{ strip: Array(101).fill('Waist') }],
    [{ gallery: 'https://x.ch/a.png' }], [{ gallery: [5] }], [{ gallery: ['http://x.ch/a.png'] }],
    [{ gallery: Array(5).fill('https://x.ch/a.png') }], [{ arrivals: 'sometimes' }], [{ arrivals: 1 }],
  ])('rejects %j', (over) => {
    expect(validateProductInput(base(over)).ok).toBe(false);
  });
  it('accepts valid json shapes and image urls', () => {
    const r = validateProductInput(base({
      body: ['a'], specs: [{ k: 'Waist', v: '90' }], extra: [{ k: 'x', v: 'y' }],
      techTable: [{ l: 170, w: [130, 90, 120], r: ['a', 'b', 'c'], g: 1 }],
      card: { name: 'N', img: '/assets/a.png', isNew: true }, imageUrl: 'https://x.ch/a.png',
      strip: null,
    }));
    expect(r.ok).toBe(true);
    expect(validateProductInput(base({ imageUrl: '/assets/a.png', techTable: null })).ok).toBe(true);
    const s = validateProductInput(base({ strip: ['Waist', 'x'.repeat(200)] }));
    expect(s.ok).toBe(true);
    expect(s.value.strip).toEqual(['Waist', 'x'.repeat(200)]);
  });
  it('takes up to 4 extra images, drops blanks, and leaves an absent gallery undefined', () => {
    const g = validateProductInput(base({ gallery: [' https://x.ch/1.png ', '', '/assets/2.png', 'https://x.ch/3.png', 'https://x.ch/4.png'] }));
    expect(g.ok).toBe(true);
    expect(g.value.gallery).toEqual(['https://x.ch/1.png', '/assets/2.png', 'https://x.ch/3.png', 'https://x.ch/4.png']);
    expect(validateProductInput(base()).value.gallery).toBeUndefined();
  });
  it('takes the arrivals setting, absent = unchanged', () => {
    for (const a of ['auto', 'always', 'never']) expect(validateProductInput(base({ arrivals: a })).value.arrivals).toBe(a);
    expect(validateProductInput(base()).value.arrivals).toBeUndefined();
  });
  it('validates stock adjustments', () => {
    expect(validateStockAdjustment({ delta: 10_000, reason: 'r' }).ok).toBe(true);
    expect(validateStockAdjustment({ delta: -10_000, reason: 'r'.repeat(200) }).ok).toBe(true);
    for (const bad of [
      { delta: 0, reason: 'r' }, { delta: 1.5, reason: 'r' }, { delta: '3', reason: 'r' },
      { delta: 10_001, reason: 'r' }, { delta: -10_001, reason: 'r' },
      { delta: 1, reason: '' }, { delta: 1, reason: '   ' }, { delta: 1, reason: 'r'.repeat(201) },
      { delta: 1, reason: 5 }, { delta: 1 },
    ]) expect(validateStockAdjustment(bad).ok, JSON.stringify(bad)).toBe(false);
  });
  it('rejects non-string variant text', () => {
    for (const bad of [
      { sku: 5, label: 'L' }, { sku: 'ZAI-1', label: 5 }, { sku: 'ZAI-1', label: {} },
      { sku: 'ZAI-1', label: 'L', size: 5 }, { sku: 'ZAI-1', label: 'L', colour: {} },
    ]) expect(validateVariantInput(bad).ok, JSON.stringify(bad)).toBe(false);
  });
  it('validates variants', () => {
    expect(validateVariantInput({ sku: 'ZAI-170', label: 'L', lengthCm: 170 }).ok).toBe(true);
    for (const bad of [
      { sku: 'a', label: 'L' }, { sku: 'zai', label: 'L' }, { sku: 'ZAI-1', label: '' },
      { sku: 'ZAI-1', label: 'l'.repeat(61) }, { sku: 'ZAI-1', label: 'L', lengthCm: 49 },
      { sku: 'ZAI-1', label: 'L', lengthCm: 251 }, { sku: 'ZAI-1', label: 'L', lengthCm: 1.5 },
      { sku: 'ZAI-1', label: 'L', size: 's'.repeat(41) }, { sku: 'ZAI-1', label: 'L', priceChf: -2 },
      { sku: 'ZAI-1', label: 'L', priceChf: 1.234 },
    ]) expect(validateVariantInput(bad).ok, JSON.stringify(bad)).toBe(false);
    const r = validateVariantInput({ sku: 'ZAI-1', label: 'L', priceChf: null });
    expect(r.value.priceChf).toBeNull();
    expect(r.value.lengthCm).toBeNull();
  });
});

describe.skipIf(!url)('shop data layer (database)', () => {
  beforeAll(async () => { await initDB(); }, 60_000);
  beforeEach(async () => {
    await getPool().query('DELETE FROM shop_order_lines');
    await getPool().query('DELETE FROM shop_orders');
    await getPool().query('DELETE FROM shop_products');
    await getPool().query("DELETE FROM events WHERE id LIKE 'shoptest-%'");
    await getPool().query("DELETE FROM media_stories WHERE id LIKE 'shoptest-%'");
  });

  it('lists by status, group and order, without raw stock', async () => {
    await product({ slug: 'b', name: 'B', position: 2 });
    await product({ slug: 'a', name: 'A', position: 1 });
    await product({ slug: 'z', name: 'Z', grp: 'acc', status: 'soon' });
    await product({ slug: 'd', name: 'D', status: 'draft' });
    await product({ slug: 'x', name: 'X', status: 'archived' });
    const all = await listProducts(getPool());
    expect(all.map(p => p.slug)).toEqual(['z', 'a', 'b']); // acc < ski, then position
    expect((await listProducts(getPool(), { grp: 'ski' })).map(p => p.slug)).toEqual(['a', 'b']);
    expect((await listProducts(getPool(), { statuses: ['soon'] })).map(p => p.slug)).toEqual(['z']);
  });

  it('maps variants: active only, price override, inStock and low, no stock', async () => {
    const { p } = await product({ slug: 'skis', priceChf: 100 }, [
      { lengthCm: 170, stock: 5, position: 1 },
      { lengthCm: 160, stock: 2, priceChf: 90.5, position: 0 },
      { lengthCm: 180, stock: 0, position: 2 },
      { lengthCm: 190, stock: 3, position: 3, active: false },
    ]);
    const [got] = await listProducts(getPool());
    expect(got.id).toBe(p.id);
    expect(got.priceChf).toBe(100);
    expect(got.variants.map(v => v.lengthCm)).toEqual([160, 170, 180]);
    expect(got.variants[0]).toMatchObject({ price: 90.5, inStock: true, low: true, lengthCm: 160 });
    expect(got.variants[1]).toMatchObject({ price: 100, inStock: true, low: false });
    expect(got.variants[2]).toMatchObject({ inStock: false, low: false });
    for (const v of got.variants) {
      expect(v).not.toHaveProperty('stock');
      expect(Object.keys(v).sort()).toEqual(
        ['colour', 'id', 'inStock', 'label', 'lengthCm', 'low', 'position', 'price', 'size', 'sku']);
    }
  });

  it('flags low at exactly stock 1 and 2, not at 3 or 0', async () => {
    await product({ slug: 'lowtest' }, [
      { lengthCm: 160, stock: 0 }, { lengthCm: 170, stock: 1 }, { lengthCm: 180, stock: 2 }, { lengthCm: 190, stock: 3 },
    ]);
    const [got] = await listProducts(getPool());
    expect(got.variants.map(v => [v.inStock, v.low]))
      .toEqual([[false, false], [true, true], [true, true], [true, false]]);
  });

  it('looks up by slug honouring statuses', async () => {
    await product({ slug: 'live-one' }, [{ lengthCm: 170, stock: 1 }]);
    await product({ slug: 'soon-one', status: 'soon' });
    const p = await getProductBySlug(getPool(), 'live-one');
    expect(p.name).toBe('Alpha');
    expect(p.variants).toHaveLength(1);
    expect(await getProductBySlug(getPool(), 'soon-one')).toBeNull();
    expect((await getProductBySlug(getPool(), 'soon-one', { statuses: ['soon'] })).slug).toBe('soon-one');
    expect(await getProductBySlug(getPool(), 'nope')).toBeNull();
  });

  it('creates, updates, archives and reorders', async () => {
    const { p } = await product({
      slug: 'c1', body: ['hello'], specs: [{ k: 'a', v: 'b' }], card: { name: 'C', isNew: true },
      techTable: [{ l: 170, w: [1, 2, 3], r: ['a', 'b', 'c'], g: 1 }],
    });
    expect(p).toMatchObject({ slug: 'c1', body: ['hello'], card: { name: 'C', isNew: true } });
    expect(p.techTable).toHaveLength(1);
    expect(p.gallery).toEqual([]);
    expect(p.arrivals).toBe('auto');
    expect(Number.isFinite(Date.parse(p.createdAt))).toBe(true);
    expect((await updateProduct(getPool(), p.id, base({ slug: 'c1', arrivals: 'never' }))).arrivals).toBe('never');
    // An older client's save leaves the setting alone.
    expect((await updateProduct(getPool(), p.id, base({ slug: 'c1' }))).arrivals).toBe('never');
    expect((await listProducts(getPool())).find(x => x.slug === 'c1')).toMatchObject({ arrivals: 'never' });
    const u = await updateProduct(getPool(), p.id, base({ slug: 'c1', name: 'Renamed', priceChf: 250.5, gallery: ['/assets/a.png'] }));
    expect(u).toMatchObject({ name: 'Renamed', priceChf: 250.5, gallery: ['/assets/a.png'] });
    // A save without a gallery (the club's older editor) keeps the images.
    expect((await updateProduct(getPool(), p.id, base({ slug: 'c1', name: 'Renamed' }))).gallery).toEqual(['/assets/a.png']);
    expect((await listProducts(getPool())).find(x => x.slug === 'c1').gallery).toEqual(['/assets/a.png']);
    expect(await updateProduct(getPool(), 'missing', base())).toBeNull();

    const o2 = await product({ slug: 'c2' });
    const o3 = await product({ slug: 'c3' });
    await reorderProducts(getPool(), 'ski', [o3.p.id, p.id, o2.p.id]);
    expect((await listProducts(getPool())).map(x => x.slug)).toEqual(['c3', 'c1', 'c2']);

    expect(await archiveProduct(getPool(), p.id)).toBe(true);
    expect((await listProducts(getPool())).map(x => x.slug)).toEqual(['c3', 'c2']);
    expect((await adminListProducts(getPool())).map(x => x.slug)).not.toContain('c1');
    const withArchived = await adminListProducts(getPool(), { includeArchived: true });
    expect(withArchived.find(x => x.slug === 'c1')).toMatchObject({ status: 'archived' });
  });

  it('reorderProducts changes nothing for duplicate ids or non-array input', async () => {
    const a = await product({ slug: 'r1', position: 1 });
    const b = await product({ slug: 'r2', position: 2 });
    expect(await reorderProducts(getPool(), 'ski', [a.p.id, a.p.id])).toBe(false);
    expect(await reorderProducts(getPool(), 'ski', 'nope')).toBe(false);
    expect(await reorderProducts(getPool(), 'ski', [1, 2])).toBe(false);
    expect((await listProducts(getPool())).map(x => x.slug)).toEqual(['r1', 'r2']);
    expect(await reorderProducts(getPool(), 'ski', [b.p.id, a.p.id])).toBe(true);
    expect((await listProducts(getPool())).map(x => x.slug)).toEqual(['r2', 'r1']);
  });

  it('enforces unique slug and variant key', async () => {
    const { p } = await product({ slug: 'dup' }, [{ lengthCm: 170 }]);
    await expect(createProduct(getPool(), base({ slug: 'dup' }))).rejects.toMatchObject({ code: '23505' });
    await expect(createVariant(getPool(), p.id, { sku: 'OTHER-SKU', label: 'x', lengthCm: 170 }))
      .rejects.toMatchObject({ code: '23505' });
    await expect(createVariant(getPool(), p.id, { sku: 'SKU-DUP-0', label: 'x', lengthCm: 171 }))
      .rejects.toMatchObject({ code: '23505' });
  });

  it('admin list has totals, low count and raw stock', async () => {
    await product({ slug: 'adm' }, [
      { lengthCm: 160, stock: 1 }, { lengthCm: 170, stock: 10 }, { lengthCm: 180, stock: 0, active: false },
    ]);
    const [a] = await adminListProducts(getPool());
    expect(a.totalStock).toBe(11);
    expect(a.lowVariants).toBe(1);
    expect(a.variants).toHaveLength(3);
    expect(a.variants[0]).toHaveProperty('stock');
    expect(a.variants.map(v => v.active)).toContain(false);
  });

  it('adjusts stock, records moves, refuses below zero', async () => {
    const { vs } = await product({ slug: 'st' }, [{ lengthCm: 170, stock: 3 }]);
    const id = vs[0].id;
    expect(await adjustStock(getPool(), id, 4, 'restock', 'admin-1')).toEqual({ status: 'ok', stock: 7 });
    expect(await adjustStock(getPool(), id, -10, 'oops', 'admin-1')).toEqual({ status: 'below_zero', stock: 7 });
    expect(await adjustStock(getPool(), 'nope', 1, 'x', null)).toEqual({ status: 'not_found' });
    const moves = await listStockMoves(getPool(), id);
    expect(moves).toHaveLength(1);
    expect(moves[0]).toMatchObject({ delta: 4, reason: 'restock', adminId: 'admin-1' });
  });

  it('two concurrent -1 on stock 1: exactly one wins', async () => {
    const { vs } = await product({ slug: 'race' }, [{ lengthCm: 170, stock: 1 }]);
    const id = vs[0].id;
    const res = await Promise.all([
      adjustStock(getPool(), id, -1, 'sale', null), adjustStock(getPool(), id, -1, 'sale', null),
    ]);
    expect(res.filter(r => r.status === 'ok')).toHaveLength(1);
    expect(res.filter(r => r.status === 'below_zero')).toHaveLength(1);
    const row = await getPool().query('SELECT stock FROM shop_variants WHERE id = $1', [id]);
    expect(row.rows[0].stock).toBe(0);
    expect(await listStockMoves(getPool(), id)).toHaveLength(1);
  });

  it('updates variants and deletes or deactivates', async () => {
    const { vs } = await product({ slug: 'vv' }, [{ lengthCm: 170, stock: 2 }, { lengthCm: 180, stock: 0 }]);
    const u = await updateVariant(getPool(), vs[0].id, { sku: 'NEW-SKU', label: 'New', lengthCm: 170, priceChf: 77 });
    expect(u).toMatchObject({ sku: 'NEW-SKU', label: 'New', priceChf: 77 });
    expect(await updateVariant(getPool(), 'missing', { sku: 'AB', label: 'x' })).toBeNull();

    // Never moved: hard delete. Has stock history: deactivate.
    expect(await deleteOrDeactivateVariant(getPool(), vs[1].id)).toBe('deleted');
    await adjustStock(getPool(), vs[0].id, 1, 'restock', null);
    expect(await deleteOrDeactivateVariant(getPool(), vs[0].id)).toBe('deactivated');
    const left = await getPool().query(
      'SELECT active FROM shop_variants WHERE product_id IN (SELECT id FROM shop_products WHERE slug = $1)', ['vv']);
    expect(left.rows).toEqual([{ active: false }]);
  });

  it('deactivates, not deletes, a stock-0 variant with move history', async () => {
    const { vs } = await product({ slug: 'hist' }, [{ lengthCm: 170, stock: 1 }]);
    await adjustStock(getPool(), vs[0].id, -1, 'sale', null);
    expect(await deleteOrDeactivateVariant(getPool(), vs[0].id)).toBe('deactivated');
    expect(await listStockMoves(getPool(), vs[0].id)).toHaveLength(1);
    expect(await deleteOrDeactivateVariant(getPool(), 'missing')).toBeNull();
  });

  it('lists main-site events: upcoming and the last 12 months of past', async () => {
    const now = new Date('2026-12-01T12:00:00Z');
    const ins = (id, date, show = true) => getPool().query(
      `INSERT INTO events (id, title, tag, location, date, description, image_url, tier, max_attendees, show_on_main)
       VALUES ($1, $2, 'community', 'Zug', $3, 'd', '/x.png', 'all', 10, $4)`,
      [`shoptest-${id}`, `E ${id}`, date, show]);
    await ins('soon', '2026-12-20T18:00:00Z');
    await ins('later', '2027-02-01T18:00:00Z');
    await ins('recent', '2026-10-01T18:00:00Z');
    await ins('older', '2026-03-01T18:00:00Z');
    await ins('ancient', '2025-06-01T18:00:00Z');
    await ins('hidden', '2026-12-25T18:00:00Z', false);
    const { upcoming, past } = await listMainEvents(getPool(), now);
    expect(upcoming.map(e => e.id)).toEqual(['shoptest-soon', 'shoptest-later']);
    expect(past.map(e => e.id)).toEqual(['shoptest-recent', 'shoptest-older']);
    expect(upcoming[0]).toMatchObject({
      title: 'E soon', tag: 'community', location: 'Zug', imageUrl: '/x.png', tier: 'all', maxAttendees: 10,
      priceChf: 0, discountPriceChf: null,
    });
    await getPool().query(`UPDATE events SET price_chf = 1555, discount_price_chf = 1200.5 WHERE id = 'shoptest-later'`);
    const again = await listMainEvents(getPool(), now);
    expect(again.upcoming[1]).toMatchObject({ priceChf: 1555, discountPriceChf: 1200.5 });
  });

  it('lists main-site stories and looks one up by slug', async () => {
    const ins = (id, slug, over = {}) => getPool().query(
      `INSERT INTO media_stories (id, title, media_type, category, description, media_url, thumbnail_url,
         duration, exclusive, published_at, featured, active, show_on_main, slug, body)
       VALUES ($1, $2, 'article', 'editorial', 'desc', $8, '/t.png', '', $9, $3, false, $4, $5, $6, $7)`,
      [`shoptest-${id}`, `S ${id}`, over.at || '2026-11-01T00:00:00Z', over.active ?? true,
        over.show ?? true, slug, JSON.stringify(['para']), `https://media.example/${id}.mp4`,
        over.exclusive ?? false]);
    await ins('old', 'old-story', { at: '2026-01-01T00:00:00Z' });
    await ins('new', 'new-story');
    await ins('off', 'off-story', { show: false });
    await ins('inactive', 'inactive-story', { active: false });
    await ins('noslug', null);
    await ins('members', 'members-story', { at: '2025-06-01T00:00:00Z', exclusive: true });
    // Scheduled: the main site waits for the publish date, like the club does.
    await ins('later', 'later-story', { at: new Date(Date.now() + 86_400_000).toISOString() });
    expect(await getMainStory(getPool(), 'later-story')).toBeNull();
    const list = await listMainStories(getPool());
    expect(list.map(s => s.slug)).toEqual(['new-story', 'old-story', 'members-story']);
    expect(list[0]).toMatchObject({ title: 'S new', thumbnailUrl: '/t.png', category: 'editorial', mediaUrl: 'https://media.example/new.mp4' });
    // An exclusive story is listed, but its media link stays with the club.
    expect(list[2]).not.toHaveProperty('mediaUrl');
    expect(list[2]).not.toHaveProperty('exclusive');
    expect(await getMainStory(getPool(), 'members-story')).not.toHaveProperty('mediaUrl');
    const one = await getMainStory(getPool(), 'new-story');
    expect(one).toMatchObject({ slug: 'new-story', body: ['para'], title: 'S new' });
    expect(await getMainStory(getPool(), 'off-story')).toBeNull();
    expect(await getMainStory(getPool(), 'inactive-story')).toBeNull();
    expect(await getMainStory(getPool(), 'missing')).toBeNull();
  });
});

import { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppContext } from '../../context/AppContext';
import { apiService } from '../../services/api';
import { usePendingOrders } from '../../hooks/usePendingOrders';
import PromoManager from '../Promo/admin/PromoManager';
import ShopManager from '../Admin/shop/ShopManager';
import MainEventsManager from '../Admin/shop/MainEventsManager';

// The main-site admin (Shop tab, main-site events, story main-site fields) is
// shown only where VITE_MAIN_SITE_ADMIN=true, so the live club keeps its admin
// unchanged until the main site goes live.
const MAIN_SITE_ADMIN = import.meta.env.VITE_MAIN_SITE_ADMIN === 'true';

const C = {
  black: '#0a0a0a', white: '#f5f4f0', red: '#7A222E',
  gray: '#6a6a6a', border: '#e0ddd6', surface: '#f0ede6',
  pureWhite: '#ffffff', green: '#4caf7d', font: "'Inter', sans-serif",
  mid: '#2e2e2e',
};
const BR = `1px solid ${C.border}`;
const LABEL: React.CSSProperties = {
  fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase',
  color: C.gray, fontWeight: 500, marginBottom: 6,
};
const RED_LABEL: React.CSSProperties = {
  fontSize: 11, letterSpacing: '0.3em', textTransform: 'uppercase',
  color: C.red, fontWeight: 500, fontFamily: C.font,
};
const INPUT: React.CSSProperties = {
  width: '100%', padding: '10px 12px', border: BR, fontSize: 13,
  fontFamily: C.font, borderRadius: 4, boxSizing: 'border-box' as const,
  background: C.pureWhite,
};
const BTN_PRIMARY: React.CSSProperties = {
  padding: '10px 20px', fontSize: 11, fontWeight: 600, letterSpacing: '0.1em',
  textTransform: 'uppercase', border: 'none', borderRadius: 4,
  background: C.red, color: '#fff', cursor: 'pointer', fontFamily: C.font,
};
const BTN_SECONDARY: React.CSSProperties = {
  ...BTN_PRIMARY, background: 'transparent', border: `1px solid ${C.border}`, color: C.mid,
};
const BTN_DANGER: React.CSSProperties = {
  ...BTN_PRIMARY, background: 'transparent', border: `1px solid ${C.red}`, color: C.red,
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={LABEL}>{label}</div>
      {children}
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, boxSizing: 'border-box' as const }} onClick={onClose}>
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)' }} />
      <div style={{
        position: 'relative', background: C.pureWhite, borderRadius: 12, padding: 'clamp(16px, 4vw, 28px)',
        width: '100%', maxWidth: 540, boxSizing: 'border-box' as const,
        maxHeight: '90vh', overflow: 'auto', WebkitOverflowScrolling: 'touch',
      }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h2 style={{ fontSize: 18, fontWeight: 400, margin: 0 }}>{title}</h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: C.gray }}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ── Product Dropdown ─────────────────────────────────── */
interface Product {
  id: string;
  name: string;
  image: string;
  description: string;
  price: string;
  currency: string;
  contractAddress?: string;
}

function inferCategory(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('ski suit') || n.includes('hoodie') || n.includes('gilet') || n.includes('midlayer') || n.includes('shirt') || n.includes('beanie')) return 'apparel';
  if (n.includes('goggle') || n.includes('helmet') || n.includes('capalina') || n.includes('carbon')) return 'accessories';
  if (n.includes('experience')) return 'experience';
  return 'skis';
}

function ProductDropdown({
  products,
  selectedId,
  onSelect,
}: {
  products: Product[];
  selectedId: string | null;
  onSelect: (p: Product | null) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const selected = products.find(p => p.id === selectedId);
  const filtered = products.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <div
        onClick={() => setOpen(!open)}
        style={{
          ...INPUT,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          minHeight: 42,
          background: C.pureWhite,
        }}
      >
        {selected ? (
          <>
            <img
              src={selected.image}
              alt=""
              style={{ width: 28, height: 28, borderRadius: 4, objectFit: 'cover', flexShrink: 0 }}
            />
            <span style={{ fontSize: 13, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {selected.name}
            </span>
            <span style={{ fontSize: 11, color: C.gray, flexShrink: 0 }}>
              CHF {selected.price}
            </span>
          </>
        ) : (
          <span style={{ fontSize: 13, color: C.gray }}>{t('adminStore.common.selectPlaceholder')}</span>
        )}
        <span style={{ marginLeft: 'auto', fontSize: 10, color: C.gray, flexShrink: 0 }}>▼</span>
      </div>

      {selected && (
        <button
          onClick={(e) => { e.stopPropagation(); onSelect(null); }}
          style={{
            position: 'absolute', right: 32, top: '50%', transform: 'translateY(-50%)',
            background: 'none', border: 'none', fontSize: 14, cursor: 'pointer',
            color: C.gray, padding: '0 4px',
          }}
          title={t('adminStore.common.clearSelection')}
        >
          ×
        </button>
      )}

      {open && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100,
          background: C.pureWhite, border: BR, borderRadius: '0 0 8px 8px',
          boxShadow: '0 8px 24px rgba(0,0,0,0.12)', maxHeight: 320, overflow: 'hidden',
          display: 'flex', flexDirection: 'column',
        }}>
          <div style={{ padding: '8px 10px', borderBottom: BR }}>
            <input
              autoFocus
              placeholder={t('adminStore.common.searchPlaceholder')}
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{
                ...INPUT,
                border: 'none',
                background: C.surface,
                borderRadius: 6,
                fontSize: 12,
                padding: '8px 10px',
              }}
            />
          </div>
          <div style={{ overflowY: 'auto', maxHeight: 260 }}>
            {filtered.length === 0 && (
              <div style={{ padding: 16, textAlign: 'center', fontSize: 12, color: C.gray }}>
                {t('adminStore.common.noProductsMatch', { search })}
              </div>
            )}
            {filtered.map(p => (
              <div
                key={p.id}
                onClick={() => { onSelect(p); setOpen(false); setSearch(''); }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '8px 12px', cursor: 'pointer',
                  transition: 'background 0.15s',
                  background: p.id === selectedId ? C.surface : 'transparent',
                }}
                onMouseEnter={e => (e.currentTarget.style.background = C.surface)}
                onMouseLeave={e => (e.currentTarget.style.background = p.id === selectedId ? C.surface : 'transparent')}
              >
                <img
                  src={p.image}
                  alt=""
                  style={{ width: 36, height: 36, borderRadius: 4, objectFit: 'cover', flexShrink: 0 }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    fontSize: 13, fontWeight: 500, overflow: 'hidden',
                    textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>
                    {p.name}
                  </div>
                  <div style={{ fontSize: 11, color: C.gray }}>
                    CHF {p.price} · {inferCategory(p.name)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// DEALS MANAGER
// ═══════════════════════════════════════════════════════════
function DealsManager() {
  const { t } = useTranslation();
  const [deals, setDeals] = useState<any[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [imageUploading, setImageUploading] = useState(false);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await apiService.get('/store/deals');
      // As an admin this endpoint intentionally also returns deactivated
      // ("deleted") deals for audit purposes — but this list's own Remove
      // button calls the same soft-delete, so without filtering these out,
      // clicking Remove appeared to do nothing: the deal never actually
      // disappeared from view even though the deactivation succeeded.
      if (r.data?.success) setDeals((r.data.data || []).filter((d: any) => d.active !== false));
    } catch {} finally { setLoading(false); }
  }, []);

  const loadProducts = useCallback(async () => {
    try {
      const r = await apiService.get('/products/catalog');
      if (r.data?.success) {
        const catalog = (r.data.data || []).filter(
          (p: Product) => !p.name.toLowerCase().includes('experience club card')
        );
        setProducts(catalog);
      }
    } catch {}
  }, []);

  useEffect(() => { load(); loadProducts(); }, [load, loadProducts]);

  /**
   * Turn a displayed price into something a numeric column will accept.
   *
   * The prefill previously stripped only U+0027, but Swiss grouping is
   * rendered with U+2019 by newer ICU (Chrome's differs from Node's), and a
   * value can also arrive with a currency prefix or a non-breaking space.
   * Anything that survived went into a `type="number"` input, which renders a
   * non-numeric string as BLANK — so the field looked empty while the bad
   * string sat in state, and Postgres rejected it on save with "invalid input
   * syntax for type numeric".
   */
  const toNumericString = (v: unknown): string => {
    if (v == null) return '';
    let x = String(v).trim();
    if (!x) return '';
    x = x.replace(/['’  \s]/g, '');   // apostrophe variants, spaces
    x = x.replace(/[A-Za-z]+/g, '');                 // CHF, EUR, ...
    if (x.includes(',') && !x.includes('.')) x = x.replace(',', '.');
    else x = x.replace(/,/g, '');
    return x;
  };

  const save = async () => {
    // A points-only deal has no money path at all: the server forces
    // price_chf and max_points_discount to 0 and only keeps points_price.
    // Mirror that here so what we send is exactly what gets stored.
    const pointsOnly = editing.points_only === true;
    const pointsPrice = Math.trunc(Number(editing.points_price));
    if (pointsOnly && (!Number.isFinite(pointsPrice) || pointsPrice <= 0)) {
      setFormError(t('adminStore.dealForm.pointsPriceRequired'));
      return;
    }

    // Money deals: the price must be a real number before it reaches a numeric
    // column. Caught here so the admin sees a field message rather than a raw
    // Postgres error in an alert box.
    const priceStr = toNumericString(editing.price_chf);
    const priceNum = Number(priceStr);
    if (!pointsOnly && (priceStr === '' || !Number.isFinite(priceNum) || priceNum < 0)) {
      setFormError(t('adminStore.dealForm.priceInvalid'));
      return;
    }
    const discountStr = toNumericString(editing.max_points_discount);
    const discountNum = discountStr === '' ? 0 : Number(discountStr);
    if (!pointsOnly && !Number.isFinite(discountNum)) {
      setFormError(t('adminStore.dealForm.discountInvalid'));
      return;
    }

    setFormError(null);
    const payload = pointsOnly
      ? { ...editing, points_only: true, points_price: pointsPrice, price_chf: 0, max_points_discount: 0 }
      : { ...editing, points_only: false, points_price: 0,
          price_chf: priceNum, max_points_discount: Math.trunc(discountNum),
          discount_percent: Math.min(100, Math.max(0, parseInt(editing.discount_percent, 10) || 0)) };
    setSaving(true);
    try {
      if (editing.id) {
        await apiService.put(`/store/deals/admin/${editing.id}`, payload);
      } else {
        await apiService.post('/store/deals/admin', payload);
      }
      setEditing(null);
      load();
    } catch (e: any) {
      // The form has an inline error slot; a browser alert() was how a raw
      // Postgres message ended up in front of the admin.
      const d = e?.response?.data;
      setFormError(d?.detail || d?.error || t('adminStore.common.saveFailed'));
    } finally { setSaving(false); }
  };

  const remove = async (id: string) => {
    if (!confirm(t('adminStore.dealForm.confirmDeactivate'))) return;
    try {
      await apiService.delete(`/store/deals/admin/${id}`);
      load();
    } catch (e: any) {
      alert(e?.response?.data?.error || t('adminStore.common.saveFailed'));
    }
  };

  const set = (key: string, val: any) => {
    setFormError(null);
    setEditing((p: any) => ({ ...p, [key]: val }));
  };

  const closeForm = () => { setEditing(null); setFormError(null); };

  const handleProductSelect = (product: Product | null) => {
    if (!product) {
      set('product_id', null);
      set('contract_address', '');
      return;
    }
    // Follow the newly selected product for every auto-filled field,
    // including title/description — these previously only filled in when
    // empty, so re-picking a different product after an initial selection
    // (e.g. correcting a wrong pick) left the OLD product's title/description
    // behind while image/category/contract_address correctly updated to the
    // new one. That mismatch is exactly how several unrelated deals ended up
    // titled after one particular product.
    setEditing((prev: any) => ({
      ...prev,
      product_id: product.id,
      title: product.name,
      description: product.description || `Exclusive deal on ${product.name}`,
      category: inferCategory(product.name),
      image_url: product.image || '',
      price_chf: product.price ? toNumericString(product.price) : prev.price_chf,
      contract_address: product.contractAddress || '',
    }));
  };

  // Read the file in the browser and hand the server a base64 data URI, matching
  // how avatar upload already works rather than introducing multipart here.
  const uploadDealImage = async (file: File) => {
    setImageUploadError(null);

    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      setImageUploadError(t('adminStore.dealForm.imageUploadTypeError'));
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setImageUploadError(t('adminStore.dealForm.imageUploadSizeError'));
      return;
    }

    setImageUploading(true);
    try {
      const dataUri = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('read-failed'));
        reader.readAsDataURL(file);
      });

      const r = await apiService.post('/store/deals/admin/upload-image', { image: dataUri });
      const url = (r.data as any)?.data?.url;
      if (!url) throw new Error((r.data as any)?.error || 'no-url');
      set('image_url', url);
    } catch (err: any) {
      const data = err?.response?.data;
      setImageUploadError(
        data?.detail || data?.error || err?.message || t('adminStore.dealForm.imageUploadFailed')
      );
    } finally {
      setImageUploading(false);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <div style={{ fontSize: 13, color: C.gray }}>{t('adminStore.list.dealsCount', { count: deals.length })}</div>
        <button style={BTN_PRIMARY} onClick={() => { setFormError(null); setEditing({
          title: '', description: '', category: 'accessories', price_chf: '',
          max_points_discount: 0, discount_percent: 0, image_url: '', ends_at: '', spots_total: 0,
          featured: false, product_id: null, contract_address: '',
          points_only: false, points_price: '',
        }); }}>{t('adminStore.list.newDeal')}</button>
      </div>

      {loading && <div style={{ textAlign: 'center', padding: 32, color: C.gray, fontSize: 13 }}>{t('adminStore.common.loading')}</div>}

      {!loading && deals.length === 0 && (
        <div style={{ textAlign: 'center', padding: 48, color: C.gray, fontSize: 14 }}>{t('adminStore.list.noDeals')}</div>
      )}

      {!loading && deals.map(d => (
        <div key={d.id} style={{
          display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10,
          padding: '14px 16px', border: BR, borderRadius: 8, marginBottom: 8,
          background: C.pureWhite,
        }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flex: '1 1 220px', minWidth: 0 }}>
            {d.image_url && (
              <img src={d.image_url} alt="" style={{ width: 40, height: 40, borderRadius: 4, objectFit: 'cover', flexShrink: 0 }} />
            )}
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <span style={{ fontSize: 14, fontWeight: 600, wordBreak: 'break-word' }}>{d.title}</span>
                {d.featured && <span style={{ fontSize: 8, fontWeight: 700, padding: '2px 6px', background: C.red, color: '#fff', borderRadius: 2, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{t('adminStore.common.featured')}</span>}
                {d.contract_address && <span style={{ fontSize: 8, fontWeight: 700, padding: '2px 6px', background: C.green, color: '#fff', borderRadius: 2, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{t('adminStore.list.nft')}</span>}
                {d.points_only && <span style={{ fontSize: 8, fontWeight: 700, padding: '2px 6px', background: C.mid, color: '#fff', borderRadius: 2, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{t('adminStore.list.pointsOnly')}</span>}
              </div>
              <div style={{ fontSize: 12, color: C.gray }}>
                {/* A points-only deal is stored with price_chf = 0, so showing
                    "CHF 0" here would read as a free item. Show its points cost. */}
                {d.points_only
                  ? t('adminStore.list.pointsCost', { points: (parseInt(d.points_price, 10) || 0).toLocaleString('de-CH') })
                  : `CHF ${parseFloat(d.price_chf).toLocaleString('de-CH')}`} · {d.category}
                {d.ends_at && ` · ${t('adminStore.list.endsOn', { date: new Date(d.ends_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) })}`}
                {d.spots_total > 0 && ` · ${t('adminStore.list.spotsLeft', { left: d.spots_left, total: d.spots_total })}`}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
            <button style={BTN_SECONDARY} onClick={() => { setFormError(null); setEditing({
              ...d,
              price_chf: String(d.price_chf),
              points_only: d.points_only === true,
              // The form binds points_price as a string like price_chf, so the
              // number coming back from the API is normalised on the way in and
              // parsed again on save.
              points_price: d.points_price == null ? '' : String(d.points_price),
            }); }}>{t('adminStore.common.edit')}</button>
            <button style={BTN_DANGER} onClick={() => remove(d.id)}>{t('adminStore.common.remove')}</button>
          </div>
        </div>
      ))}

      {editing && (
        <Modal title={editing.id ? t('adminStore.dealForm.editTitle') : t('adminStore.dealForm.newTitle')} onClose={closeForm}>
          {/* ── Product selection ── */}
          <Field label={t('adminStore.dealForm.linkProduct')}>
            <ProductDropdown
              products={products}
              selectedId={editing.product_id || null}
              onSelect={handleProductSelect}
            />
          </Field>

          {/* Inherited preview */}
          {editing.product_id && editing.image_url && (
            <div style={{
              display: 'flex', gap: 12, alignItems: 'center',
              padding: '10px 14px', background: C.surface, borderRadius: 8,
              marginBottom: 16, border: BR,
            }}>
              <img
                src={editing.image_url}
                alt=""
                style={{ width: 48, height: 48, borderRadius: 6, objectFit: 'cover', flexShrink: 0 }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 11, color: C.gray, marginBottom: 2 }}>{t('adminStore.dealForm.inheritedFrom')}</div>
                <div style={{ fontSize: 13, fontWeight: 500 }}>
                  {editing.title} — {editing.points_only === true
                    ? t('adminStore.list.pointsCost', { points: (parseInt(editing.points_price, 10) || 0).toLocaleString('de-CH') })
                    : `CHF ${editing.price_chf}`}
                </div>
                <div style={{ fontSize: 11, color: C.gray }}>
                  {editing.category}
                  {editing.contract_address && <span style={{ color: C.green }}> · {t('adminStore.dealForm.nftAutoMint')}</span>}
                </div>
              </div>
            </div>
          )}

          <Field label={t('adminStore.dealForm.title')}>
            <input style={INPUT} value={editing.title || ''} onChange={e => set('title', e.target.value)} placeholder={t('adminStore.dealForm.titlePlaceholder')} />
          </Field>
          <Field label={t('adminStore.dealForm.description')}>
            <textarea style={{ ...INPUT, minHeight: 60, resize: 'vertical' }} value={editing.description || ''} onChange={e => set('description', e.target.value)} />
          </Field>
          {/* ── Redemption mode ──
              Points-only deals have no money path: the server zeroes price_chf
              and max_points_discount, so those two inputs are removed from the
              form while the toggle is on instead of accepting a value that
              would silently be discarded on save. */}
          <div style={{
            padding: '12px 14px', border: BR, borderRadius: 8,
            background: editing.points_only === true ? C.surface : C.pureWhite, marginBottom: 16,
          }}>
            <label style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input type="checkbox" checked={editing.points_only === true} onChange={e => set('points_only', e.target.checked)} />
              {t('adminStore.dealForm.pointsOnly')}
            </label>
            <div style={{ fontSize: 11, color: C.gray, marginTop: 6, lineHeight: 1.5 }}>
              {editing.points_only === true
                ? t('adminStore.dealForm.pointsOnlyOnHint')
                : t('adminStore.dealForm.pointsOnlyOffHint')}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
            <Field label={t('adminStore.dealForm.category')}>
              <select style={INPUT} value={editing.category || 'accessories'} onChange={e => set('category', e.target.value)}>
                <option value="accessories">{t('adminStore.dealForm.categoryOptions.accessories')}</option>
                <option value="apparel">{t('adminStore.dealForm.categoryOptions.apparel')}</option>
                <option value="skis">{t('adminStore.dealForm.categoryOptions.skis')}</option>
                <option value="event">{t('adminStore.dealForm.categoryOptions.event')}</option>
                <option value="experience">{t('adminStore.dealForm.categoryOptions.experience')}</option>
              </select>
            </Field>
            {editing.points_only === true ? (
              <Field label={t('adminStore.dealForm.pointsPrice')}>
                <input style={INPUT} type="number" min="1" step="1" value={editing.points_price ?? ''} onChange={e => set('points_price', e.target.value)} placeholder="500" />
              </Field>
            ) : (
              <Field label={t('adminStore.dealForm.price')}>
                <input style={INPUT} type="number" step="0.01" value={editing.price_chf || ''} onChange={e => set('price_chf', e.target.value)} />
              </Field>
            )}
          </div>
          {/* Discount off the list price. Percentage and resulting price are two
              views of one value: editing either updates the other, and only the
              percentage is stored, so the pair cannot disagree after a price
              change. The list price stays in price_chf so the card can strike
              it through. */}
          {editing.points_only !== true && (() => {
            const list = Number(toNumericString(editing.price_chf)) || 0;
            const pct = Math.min(100, Math.max(0, parseInt(editing.discount_percent, 10) || 0));
            const discounted = Math.round(list * (1 - pct / 100) * 100) / 100;
            const setFromPrice = (raw: string) => {
              const val = Number(toNumericString(raw));
              if (!list || !Number.isFinite(val)) { set('discount_percent', 0); return; }
              const nextPct = Math.min(100, Math.max(0, Math.round((1 - val / list) * 100)));
              set('discount_percent', nextPct);
            };
            return (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                <Field label={t('adminStore.dealForm.discountPercent')}>
                  <input
                    style={INPUT} type="number" min="0" max="100" step="1"
                    value={editing.discount_percent ?? 0}
                    onChange={e => set('discount_percent', Math.min(100, Math.max(0, parseInt(e.target.value, 10) || 0)))}
                  />
                  <div style={{ fontSize: 11, color: C.gray, marginTop: 6 }}>
                    {t('adminStore.dealForm.discountPercentHint')}
                  </div>
                </Field>
                <Field label={t('adminStore.dealForm.discountedPrice')}>
                  <input
                    style={INPUT} type="number" step="0.01" min="0"
                    value={list ? discounted : ''}
                    onChange={e => setFromPrice(e.target.value)}
                    disabled={!list}
                  />
                  <div style={{ fontSize: 11, color: C.gray, marginTop: 6 }}>
                    {list
                      ? (pct > 0
                          ? t('adminStore.dealForm.discountedPriceHint', {
                              list: list.toLocaleString('de-CH', { minimumFractionDigits: 2 }), pct })
                          : t('adminStore.dealForm.noDiscount'))
                      : t('adminStore.dealForm.discountNeedsPrice')}
                  </div>
                </Field>
              </div>
            );
          })()}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
            {editing.points_only !== true && (
              <Field label={t('adminStore.dealForm.maxPointsDiscount')}>
                {/* Optional per deal: 0 means this deal does not accept points.
                    The server clamps anything above the payable price. */}
                <input
                  style={INPUT} type="number" min="0" step="100"
                  value={editing.max_points_discount ?? 0}
                  onChange={e => set('max_points_discount', Math.max(0, parseInt(e.target.value, 10) || 0))}
                />
                {(() => {
                  const payable = (Number(toNumericString(editing.price_chf)) || 0)
                    * (1 - Math.min(100, Math.max(0, parseInt(editing.discount_percent, 10) || 0)) / 100);
                  const full = Math.round(payable * 100);
                  const cap = Math.max(0, parseInt(editing.max_points_discount, 10) || 0);
                  return (
                    <div style={{ fontSize: 11, color: C.gray, marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                      <span>
                        {cap === 0
                          ? t('adminStore.dealForm.pointsOff')
                          : t('adminStore.dealForm.pointsCapValue', {
                              chf: (Math.min(cap, full) / 100).toLocaleString('de-CH', { minimumFractionDigits: 2 }),
                            })}
                      </span>
                      {full > 0 && cap !== full && (
                        <button
                          type="button"
                          onClick={() => set('max_points_discount', full)}
                          style={{
                            background: 'none', border: 'none', padding: 0, cursor: 'pointer',
                            color: C.red, fontSize: 11, textDecoration: 'underline', fontFamily: C.font,
                          }}
                        >
                          {t('adminStore.dealForm.pointsCoverFull', { points: full.toLocaleString('de-CH') })}
                        </button>
                      )}
                      {cap > 0 && (
                        <button
                          type="button"
                          onClick={() => set('max_points_discount', 0)}
                          style={{
                            background: 'none', border: 'none', padding: 0, cursor: 'pointer',
                            color: C.gray, fontSize: 11, textDecoration: 'underline', fontFamily: C.font,
                          }}
                        >
                          {t('adminStore.dealForm.pointsTurnOff')}
                        </button>
                      )}
                    </div>
                  );
                })()}
              </Field>
            )}
            <Field label={t('adminStore.dealForm.totalSpots')}>
              <input style={INPUT} type="number" value={editing.spots_total || 0} onChange={e => set('spots_total', parseInt(e.target.value) || 0)} />
            </Field>
          </div>
          <Field label={t('adminStore.dealForm.imageUrl')}>
            <input style={INPUT} value={editing.image_url || ''} onChange={e => set('image_url', e.target.value)} placeholder="https://..." />
            {/* Uploading pins the file to our own Pinata account. Pasting a URL
                from a third-party image host still works, but those free tiers
                reap unreferenced uploads and the card loses its photo later. */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8, flexWrap: 'wrap' }}>
              <label style={{
                ...BTN_SECONDARY, cursor: imageUploading ? 'wait' : 'pointer',
                opacity: imageUploading ? 0.6 : 1, margin: 0,
              }}>
                {imageUploading
                  ? t('adminStore.dealForm.imageUploading')
                  : t('adminStore.dealForm.imageUploadButton')}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={imageUploading}
                  style={{ display: 'none' }}
                  onChange={e => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) void uploadDealImage(file);
                  }}
                />
              </label>
              <span style={{ fontSize: 11, color: C.gray }}>
                {t('adminStore.dealForm.imageUploadHint')}
              </span>
            </div>
            {imageUploadError && (
              <div style={{ color: C.red, fontSize: 12, marginTop: 6 }}>{imageUploadError}</div>
            )}
            {editing.image_url && !editing.product_id && (
              <img
                src={editing.image_url}
                alt=""
                style={{
                  marginTop: 10, width: 96, height: 72, objectFit: 'cover',
                  borderRadius: 6, border: BR, display: 'block',
                }}
              />
            )}
          </Field>
          <Field label={t('adminStore.dealForm.endsAt')}>
            <input style={INPUT} type="datetime-local" value={editing.ends_at ? editing.ends_at.slice(0, 16) : ''} onChange={e => set('ends_at', e.target.value ? new Date(e.target.value).toISOString() : null)} />
          </Field>
          <div style={{ display: 'flex', gap: 16, marginBottom: 20 }}>
            <label style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
              <input type="checkbox" checked={editing.featured === true} onChange={e => set('featured', e.target.checked)} />
              {t('adminStore.common.featured')}
            </label>
          </div>
          {formError && (
            <div style={{ fontSize: 12, color: C.red, marginBottom: 12, textAlign: 'right', lineHeight: 1.5 }}>
              {formError}
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button style={BTN_SECONDARY} onClick={closeForm}>{t('adminStore.common.cancel')}</button>
            {/* A points-only deal has no CHF price to require; its points price
                is validated in save() so the admin gets a reason, not a
                permanently greyed-out button. */}
            <button style={{ ...BTN_PRIMARY, opacity: saving ? 0.6 : 1 }} onClick={save} disabled={saving || !editing.title || (editing.points_only !== true && !editing.price_chf)}>
              {saving ? t('adminStore.common.saving') : editing.id ? t('adminStore.common.update') : t('adminStore.common.create')}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// COLLECTIBLES MANAGER
// ═══════════════════════════════════════════════════════════
function CollectiblesManager() {
  const { t } = useTranslation();
  const [series, setSeries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await apiService.get('/store/collectibles/series');
      if (r.data?.success) setSeries(r.data.data || []);
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div>
      <div style={{ padding: '16px 20px', background: C.surface, borderRadius: 8, marginBottom: 20, border: BR }}>
        <div style={{ fontSize: 13, color: C.gray, lineHeight: 1.6 }}>
          {t('adminStore.collectibles.infoText')}
        </div>
      </div>

      {loading && <div style={{ textAlign: 'center', padding: 32, color: C.gray, fontSize: 13 }}>{t('adminStore.common.loading')}</div>}

      {!loading && series.length === 0 && (
        <div style={{ textAlign: 'center', padding: 48, color: C.gray, fontSize: 14 }}>{t('adminStore.collectibles.noSeries')}</div>
      )}

      {!loading && series.map(s => (
        <div key={s.id} style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
            <div>
              <div style={{ fontSize: 16, fontWeight: 600 }}>{s.name}</div>
              <div style={{ fontSize: 12, color: C.gray }}>
                {t('adminStore.collectibles.season', { season: s.season })} · {t('adminStore.collectibles.cardsCount', { count: s.totalCards })} · {t('adminStore.collectibles.claimedByYou', { count: s.claimedCount })}
              </div>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 10 }}>
            {s.cards.map((card: any) => (
              <div key={card.id} style={{
                padding: '12px 14px', border: BR, borderRadius: 6,
                background: card.locked ? C.surface : C.pureWhite,
                opacity: card.locked ? 0.7 : 1,
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>{card.cardNumber}. {card.name}</span>
                  <span style={{
                    fontSize: 8, fontWeight: 700, padding: '2px 6px', borderRadius: 2,
                    textTransform: 'uppercase', letterSpacing: '0.1em',
                    background: card.rarity === 'epic' ? C.red : card.rarity === 'rare' ? '#b8860b' : C.gray,
                    color: '#fff',
                  }}>{card.rarity}</span>
                </div>
                <div style={{ fontSize: 11, color: C.gray }}>
                  {t('adminStore.collectibles.pts', { count: card.pointsReward })}
                  {card.locked && ` · ${card.lockReason}`}
                  {card.claimed && ` · ${t('adminStore.collectibles.claimed')}`}
                  {card.editionClosed && ` · ${t('adminStore.collectibles.closed')}`}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// MEDIA MANAGER
// ═══════════════════════════════════════════════════════════
function MediaManager() {
  const { t } = useTranslation();
  const [stories, setStories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // The admin list carries the main-site fields; the members' list does not.
      const r = await apiService.get('/store/media/admin');
      if (r.data?.success) setStories(r.data.data || []);
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    const slug = String(editing.slug || '').trim();
    if (MAIN_SITE_ADMIN && slug && (slug.length > 80 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug))) {
      alert(t('adminStore.mainSite.story.slugInvalid'));
      return;
    }
    // Paragraphs are typed separated by blank lines; the server stores a list.
    const { _bodyText, slug: _slug, show_on_main, body: _body, ...rest } = editing;
    // Without the main-site admin the story's main-site fields are not sent,
    // so saving here never changes them.
    const payload = MAIN_SITE_ADMIN ? {
      ...rest, slug, show_on_main,
      body: String(_bodyText ?? '').split(/\n{2,}/).map((x: string) => x.trim()).filter(Boolean),
    } : rest;
    setSaving(true);
    try {
      if (editing.id) {
        await apiService.put(`/store/media/admin/${editing.id}`, payload);
      } else {
        await apiService.post('/store/media/admin', payload);
      }
      setEditing(null);
      load();
    } catch (e: any) {
      const code = e?.response?.data?.error;
      alert(code === 'conflict' ? t('adminStore.mainSite.story.slugTaken') : code || t('adminStore.common.saveFailed'));
    } finally { setSaving(false); }
  };

  const remove = async (id: string) => {
    if (!confirm(t('adminStore.mediaForm.confirmRemove'))) return;
    try {
      await apiService.delete(`/store/media/admin/${id}`);
      load();
    } catch {}
  };

  const set = (key: string, val: any) => setEditing((p: any) => ({ ...p, [key]: val }));

  const fmtDate = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <div style={{ fontSize: 13, color: C.gray }}>{t('adminStore.list.storiesCount', { count: stories.length })}</div>
        <button style={BTN_PRIMARY} onClick={() => setEditing({
          title: '', media_type: 'article', category: 'editorial', description: '',
          media_url: '', thumbnail_url: '', duration: '', exclusive: true,
          published_at: new Date().toISOString(), featured: false,
          show_on_main: false, slug: '', _bodyText: '',
        })}>{t('adminStore.list.newStory')}</button>
      </div>

      {loading && <div style={{ textAlign: 'center', padding: 32, color: C.gray, fontSize: 13 }}>{t('adminStore.common.loading')}</div>}

      {!loading && stories.length === 0 && (
        <div style={{ textAlign: 'center', padding: 48, color: C.gray, fontSize: 14 }}>{t('adminStore.list.noStories')}</div>
      )}

      {!loading && stories.map(s => (
        <div key={s.id} style={{
          display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10,
          padding: '14px 16px', border: BR, borderRadius: 8, marginBottom: 8,
          background: C.pureWhite,
        }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flex: '1 1 220px', minWidth: 0 }}>
            {s.thumbnail_url && (
              <img src={s.thumbnail_url} alt="" style={{ width: 48, height: 36, borderRadius: 4, objectFit: 'cover', flexShrink: 0 }} />
            )}
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                <span style={{ fontSize: 14, fontWeight: 600, wordBreak: 'break-word' }}>{s.title}</span>
                {s.featured && <span style={{ fontSize: 8, fontWeight: 700, padding: '2px 6px', background: C.red, color: '#fff', borderRadius: 2, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{t('adminStore.common.featured')}</span>}
                {MAIN_SITE_ADMIN && s.show_on_main && <span style={{ fontSize: 8, fontWeight: 700, padding: '2px 6px', background: C.surface, color: C.mid, border: BR, borderRadius: 2, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{t('adminStore.mainSite.badge')}</span>}
              </div>
              <div style={{ fontSize: 12, color: C.gray }}>
                {s.media_type} · {s.category} · {fmtDate(s.published_at)}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
            <button style={BTN_SECONDARY} onClick={() => setEditing({ ...s, slug: s.slug || '', show_on_main: s.show_on_main === true, _bodyText: Array.isArray(s.body) ? s.body.join('\n\n') : '' })}>{t('adminStore.common.edit')}</button>
            <button style={BTN_DANGER} onClick={() => remove(s.id)}>{t('adminStore.common.remove')}</button>
          </div>
        </div>
      ))}

      {editing && (
        <Modal title={editing.id ? t('adminStore.mediaForm.editTitle') : t('adminStore.mediaForm.newTitle')} onClose={() => setEditing(null)}>
          <Field label={t('adminStore.mediaForm.title')}>
            <input style={INPUT} value={editing.title || ''} onChange={e => set('title', e.target.value)} placeholder={t('adminStore.mediaForm.titlePlaceholder')} />
          </Field>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
            <Field label={t('adminStore.mediaForm.type')}>
              <select style={INPUT} value={editing.media_type || 'article'} onChange={e => set('media_type', e.target.value)}>
                <option value="article">{t('adminStore.mediaForm.typeOptions.article')}</option>
                <option value="video">{t('adminStore.mediaForm.typeOptions.video')}</option>
                <option value="photo">{t('adminStore.mediaForm.typeOptions.photo')}</option>
                <option value="product_launch">{t('adminStore.mediaForm.typeOptions.productLaunch')}</option>
              </select>
            </Field>
            <Field label={t('adminStore.mediaForm.category')}>
              <select style={INPUT} value={editing.category || 'editorial'} onChange={e => set('category', e.target.value)}>
                <option value="editorial">{t('adminStore.mediaForm.categoryOptions.editorial')}</option>
                <option value="behind_the_scenes">{t('adminStore.mediaForm.categoryOptions.behindTheScenes')}</option>
                <option value="tech">{t('adminStore.mediaForm.categoryOptions.tech')}</option>
                <option value="lifestyle">{t('adminStore.mediaForm.categoryOptions.lifestyle')}</option>
                <option value="product">{t('adminStore.mediaForm.categoryOptions.product')}</option>
              </select>
            </Field>
          </div>
          <Field label={t('adminStore.mediaForm.description')}>
            <textarea style={{ ...INPUT, minHeight: 60, resize: 'vertical' }} value={editing.description || ''} onChange={e => set('description', e.target.value)} />
          </Field>
          <Field label={t('adminStore.mediaForm.mediaUrl')}>
            <input style={INPUT} value={editing.media_url || ''} onChange={e => set('media_url', e.target.value)} placeholder="https://..." />
          </Field>
          <Field label={t('adminStore.mediaForm.thumbnailUrl')}>
            <input style={INPUT} value={editing.thumbnail_url || ''} onChange={e => set('thumbnail_url', e.target.value)} placeholder="https://..." />
          </Field>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
            <Field label={t('adminStore.mediaForm.duration')}>
              <input style={INPUT} value={editing.duration || ''} onChange={e => set('duration', e.target.value)} placeholder="4:32" />
            </Field>
            <Field label={t('adminStore.mediaForm.publishedAt')}>
              <input style={INPUT} type="datetime-local" value={editing.published_at ? editing.published_at.slice(0, 16) : ''} onChange={e => set('published_at', e.target.value ? new Date(e.target.value).toISOString() : null)} />
            </Field>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginBottom: 20 }}>
            <label style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
              <input type="checkbox" checked={editing.exclusive !== false} onChange={e => set('exclusive', e.target.checked)} />
              {t('adminStore.mediaForm.exclusive')}
            </label>
            <label style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
              <input type="checkbox" checked={editing.featured === true} onChange={e => set('featured', e.target.checked)} />
              {t('adminStore.common.featured')}
            </label>
          </div>
          {MAIN_SITE_ADMIN && <div style={{ border: BR, borderRadius: 6, padding: '14px 14px 2px', marginBottom: 20, background: C.surface }}>
            <label style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', marginBottom: 14, fontWeight: 600 }}>
              <input type="checkbox" checked={editing.show_on_main === true} onChange={e => set('show_on_main', e.target.checked)} />
              {t('adminStore.mainSite.show')}
            </label>
            {editing.show_on_main && editing.exclusive !== false && (
              <div role="note" style={{ fontSize: 11, color: C.red, margin: '-6px 0 14px' }}>{t('adminStore.mainSite.story.exclusiveWarning')}</div>
            )}
            <Field label={t('adminStore.mainSite.story.slug')}>
              <input style={INPUT} value={editing.slug || ''} onChange={e => set('slug', e.target.value.toLowerCase())} placeholder="my-story" />
              {editing.show_on_main && !String(editing.slug || '').trim() && (
                <div style={{ fontSize: 11, color: C.red, marginTop: 6 }}>{t('adminStore.mainSite.story.slugNeeded')}</div>
              )}
            </Field>
            <Field label={t('adminStore.mainSite.story.body')}>
              <textarea style={{ ...INPUT, minHeight: 120, resize: 'vertical' }} value={editing._bodyText || ''} onChange={e => set('_bodyText', e.target.value)} />
              <div style={{ fontSize: 11, color: C.gray, marginTop: 6 }}>{t('adminStore.mainSite.story.bodyHint')}</div>
            </Field>
          </div>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button style={BTN_SECONDARY} onClick={() => setEditing(null)}>{t('adminStore.common.cancel')}</button>
            <button style={{ ...BTN_PRIMARY, opacity: saving ? 0.6 : 1 }} onClick={save} disabled={saving || !editing.title}>
              {saving ? t('adminStore.common.saving') : editing.id ? t('adminStore.common.update') : t('adminStore.common.create')}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// MAIN ADMIN STORE PAGE
// ═══════════════════════════════════════════════════════════
/* ── Orders ───────────────────────────────────────────────
   Every paid deal order, money and points-only alike, with the address the
   member gave at checkout. Event registrations are excluded — nothing to ship.
   ────────────────────────────────────────────────────────── */
interface OrderRow {
  id: string; order_ref: string; status: string; fulfilment_status: string;
  shipped_at: string | null; points_used: number; amount_chf: string;
  points_only: boolean; created_at: string;
  ship_first_name: string | null; ship_family_name: string | null;
  ship_street: string | null; ship_postcode: string | null;
  ship_city: string | null; ship_country: string | null; ship_phone: string | null;
  item_title: string | null; item_category: string | null;
  member_name: string; member_email: string;
  profile_street: string | null; profile_postcode: string | null;
  profile_city: string | null; profile_country: string | null; profile_phone: string | null;
}

/** The captured address, falling back to the profile for older orders. */
function shipTo(o: OrderRow) {
  const captured = !!(o.ship_street || o.ship_city);
  return {
    captured,
    name: [o.ship_first_name, o.ship_family_name].filter(Boolean).join(' ') || o.member_name,
    street: (captured ? o.ship_street : o.profile_street) || '',
    postcode: (captured ? o.ship_postcode : o.profile_postcode) || '',
    city: (captured ? o.ship_city : o.profile_city) || '',
    country: (captured ? o.ship_country : o.profile_country) || '',
    phone: (captured ? o.ship_phone : o.profile_phone) || '',
  };
}

function OrdersManager() {
  const { t } = useTranslation();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<OrderRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [filter, setFilter] = useState<'all' | 'to_process' | 'shipped'>('all');
  // Order emails skip silently when SMTP is unset, so the only symptom is an
  // inbox that stays empty. Surface it where the orders are.
  const [mail, setMail] = useState<{ configured: boolean; verified: boolean; inbox: string; error: string | null; hint?: string | null } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await apiService.get('/store/admin/orders');
      setOrders(((r.data as any)?.data || []) as OrderRow[]);
      setError(null);
    } catch (e: any) {
      setError(e?.response?.data?.error || t('adminStore.orders.loadFailed'));
    } finally { setLoading(false); }
  }, [t]);
  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    apiService.get('/store/admin/notifications/status')
      .then(r => setMail((r.data as any)?.data ?? null))
      .catch(() => setMail(null));
  }, []);

  const visible = orders.filter(o => filter === 'all' || o.fulfilment_status === filter);
  const fmtDate = (d: string) =>
    new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
  const money = (v: string) => `CHF ${Number(v || 0).toLocaleString('de-CH', { minimumFractionDigits: 0 })}`;

  const setShipped = async (o: OrderRow, shipped: boolean) => {
    setBusy(true);
    try {
      await apiService.post(`/store/admin/orders/${o.id}/ship`, { shipped });
      await load();
      setOpen(prev => prev && prev.id === o.id
        ? { ...prev, fulfilment_status: shipped ? 'shipped' : 'to_process' }
        : prev);
    } catch (e: any) {
      setError(e?.response?.data?.error || t('adminStore.orders.updateFailed'));
    } finally { setBusy(false); }
  };

  const copyAddress = (o: OrderRow) => {
    const a = shipTo(o);
    const text = [a.name, a.street, `${a.postcode} ${a.city}`.trim(), a.country, a.phone]
      .filter(Boolean).join('\n');
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true); setTimeout(() => setCopied(false), 2000);
    }).catch(() => { /* clipboard blocked — the address is on screen anyway */ });
  };

  if (loading) return <div style={{ padding: 24, fontSize: 13, color: C.gray }}>{t('adminStore.common.loading')}</div>;

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 20 }}>
        {(['all', 'to_process', 'shipped'] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)} style={{
            ...BTN_SECONDARY,
            background: filter === f ? C.black : 'transparent',
            color: filter === f ? '#fff' : C.mid,
            borderColor: filter === f ? C.black : C.border,
          }}>
            {t(`adminStore.orders.filters.${f}`)}
          </button>
        ))}
        <span style={{ fontSize: 12, color: C.gray, marginLeft: 'auto' }}>
          {t('adminStore.orders.count', { count: visible.length })}
        </span>
      </div>

      {mail && !mail.verified && (
        <div style={{
          padding: '12px 16px', marginBottom: 16, borderRadius: 6, fontSize: 12, lineHeight: 1.6,
          background: 'rgba(229,57,53,0.07)', border: '1px solid rgba(229,57,53,0.3)', color: '#8a1f1f',
        }}>
          <strong>{t('adminStore.orders.mailOff')}</strong>{' '}
          {t('adminStore.orders.mailOffDetail', { inbox: mail.inbox })}
          {/* Only tell someone to set the credentials when they are actually
              unset. This used to print unconditionally, so a Google policy
              rejection came with instructions to fix a variable that was
              already correct. */}
          {mail.configured === false && ' ' + t('adminStore.orders.mailOffUnset')}
          {mail.error && <div style={{ marginTop: 6, opacity: 0.8 }}>{mail.error}</div>}
          {/* The server classifies the failure — a blocked port, a refused IP
              and a bad password all read as "verification failed" otherwise. */}
          {mail.hint && <div style={{ marginTop: 6, fontWeight: 500 }}>{mail.hint}</div>}
        </div>
      )}

      {error && <div style={{ color: C.red, fontSize: 12, marginBottom: 12 }}>{error}</div>}

      {visible.length === 0 && (
        <div style={{ padding: 24, fontSize: 13, color: C.gray, textAlign: 'center', border: BR, borderRadius: 8 }}>
          {t('adminStore.orders.empty')}
        </div>
      )}

      {visible.map(o => (
        <div key={o.id} style={{
          display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12,
          padding: '14px 16px', border: BR, borderRadius: 8, marginBottom: 8, background: C.pureWhite,
        }}>
          <div style={{ minWidth: 0, flex: '1 1 240px' }}>
            <div style={{ fontSize: 10, letterSpacing: '0.14em', color: C.gray, marginBottom: 3 }}>
              {o.order_ref} · {fmtDate(o.created_at)}
            </div>
            <div style={{ fontSize: 14, fontWeight: 600, wordBreak: 'break-word' }}>
              {o.item_title || '—'}
            </div>
            <div style={{ fontSize: 12, color: C.gray }}>{o.member_name}</div>
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 500 }}>
              {o.points_only ? t('adminStore.orders.pointsOnly') : money(o.amount_chf)}
            </div>
            {o.points_used > 0 && (
              <div style={{ fontSize: 11, color: C.gray }}>
                {t('adminStore.orders.pointsApplied', { points: o.points_used.toLocaleString('de-CH') })}
              </div>
            )}
          </div>
          <span style={{
            fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase',
            padding: '4px 9px', borderRadius: 3, flexShrink: 0,
            background: o.fulfilment_status === 'shipped' ? 'rgba(76,175,125,0.15)' : 'rgba(122,34,46,0.08)',
            color: o.fulfilment_status === 'shipped' ? '#2c6b4a' : C.red,
          }}>
            {t(`adminStore.orders.status.${o.fulfilment_status}`)}
          </span>
          <button style={BTN_SECONDARY} onClick={() => { setCopied(false); setOpen(o); }}>
            {t('adminStore.orders.view')}
          </button>
        </div>
      ))}

      {open && (
        <Modal title="" onClose={() => setOpen(null)}>
          <div style={{ marginTop: -12 }}>
            <div style={{ fontSize: 10, letterSpacing: '0.16em', color: C.red, marginBottom: 4 }}>
              {open.order_ref} · {fmtDate(open.created_at)}
            </div>
            <h2 style={{ fontSize: 19, fontWeight: 400, margin: '0 0 20px' }}>{open.item_title || '—'}</h2>

            <div style={{ border: BR, borderRadius: 8, padding: 16, marginBottom: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
                <span style={LABEL}>{t('adminStore.orders.shipTo')}</span>
                <button onClick={() => copyAddress(open)} style={{
                  background: 'none', border: 'none', padding: 0, cursor: 'pointer',
                  fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase',
                  color: C.red, textDecoration: 'underline', fontFamily: C.font,
                }}>
                  {copied ? t('adminStore.orders.copied') : t('adminStore.orders.copyAddress')}
                </button>
              </div>
              {(() => {
                const a = shipTo(open);
                const lines = [a.name, a.street, `${a.postcode} ${a.city}`.trim(), a.country, a.phone].filter(Boolean);
                if (lines.length <= 1) {
                  return <div style={{ fontSize: 13, color: C.gray }}>{t('adminStore.orders.noAddress')}</div>;
                }
                return (
                  <>
                    {lines.map((l, i) => (
                      <div key={i} style={{ fontSize: 13, lineHeight: 1.7 }}>{l}</div>
                    ))}
                    {!a.captured && (
                      <div style={{ fontSize: 11, color: C.gray, marginTop: 8, fontStyle: 'italic' }}>
                        {t('adminStore.orders.fromProfile')}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            <div style={{ border: BR, borderRadius: 8, padding: 16, marginBottom: 18 }}>
              <div style={{ ...LABEL, marginBottom: 12 }}>{t('adminStore.orders.orderLabel')}</div>
              {([
                [t('adminStore.orders.member'), `${open.member_name}${open.member_email ? '\n' + open.member_email : ''}`],
                [t('adminStore.orders.item'), open.item_title || '—'],
                [t('adminStore.orders.type'), open.points_only ? t('adminStore.orders.typePoints') : t('adminStore.orders.typeDeal')],
                [t('adminStore.orders.paid'), open.points_only ? t('adminStore.orders.pointsOnly') : money(open.amount_chf)],
                [t('adminStore.orders.pointsAppliedLabel'), open.points_used > 0 ? `${open.points_used.toLocaleString('de-CH')} pts` : '—'],
                [t('adminStore.orders.statusLabel'), t(`adminStore.orders.status.${open.fulfilment_status}`)],
              ] as const).map(([k, v]) => (
                <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, padding: '6px 0' }}>
                  <span style={{ fontSize: 12, color: C.gray, flexShrink: 0 }}>{k}</span>
                  <span style={{ fontSize: 13, textAlign: 'right', whiteSpace: 'pre-line', wordBreak: 'break-word' }}>{v}</span>
                </div>
              ))}
            </div>

            {open.fulfilment_status === 'shipped' ? (
              <button style={{ ...BTN_SECONDARY, width: '100%' }} disabled={busy}
                      onClick={() => setShipped(open, false)}>
                {busy ? t('adminStore.common.saving') : t('adminStore.orders.markToProcess')}
              </button>
            ) : (
              <button style={{ ...BTN_PRIMARY, width: '100%' }} disabled={busy}
                      onClick={() => setShipped(open, true)}>
                {busy ? t('adminStore.common.saving') : t('adminStore.orders.markShipped')}
              </button>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ── Points Manager ───────────────────────────────────────
   Awards points outside the normal earn paths — an investor allocation, a
   goodwill correction. points_ledger is append-only, so a grant is a positive
   row and spends on the deals page immediately.
   ────────────────────────────────────────────────────────── */
interface MemberRow { user_id: string; name: string; email: string; balance: number }

function PointsManager() {
  const { t } = useTranslation();
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ granted: number; skipped: number; amount: number } | null>(null);
  const [confirming, setConfirming] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await apiService.get('/store/admin/members');
      setMembers(((r.data as any)?.data || []) as MemberRow[]);
      setError(null);
    } catch (e: any) {
      setError(e?.response?.data?.error || t('adminStore.points.loadFailed'));
    } finally { setLoading(false); }
  }, [t]);
  useEffect(() => { void load(); }, [load]);

  const filtered = members.filter(m => {
    const q = search.trim().toLowerCase();
    return !q || m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q);
  });
  const amountNum = Number(amount);
  const amountValid = Number.isInteger(amountNum) && amountNum !== 0 && Math.abs(amountNum) <= 1000000;
  const canSubmit = selected.size > 0 && amountValid && !submitting;

  const toggle = (id: string) => setSelected(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const allFilteredSelected = filtered.length > 0 && filtered.every(m => selected.has(m.user_id));
  const toggleAllFiltered = () => setSelected(prev => {
    const next = new Set(prev);
    if (allFilteredSelected) filtered.forEach(m => next.delete(m.user_id));
    else filtered.forEach(m => next.add(m.user_id));
    return next;
  });

  const submit = async () => {
    setSubmitting(true); setError(null);
    try {
      // One id per confirmed submission. If the response is lost and the admin
      // retries, the same id makes the server insert a no-op rather than a
      // second award.
      const batchId = (crypto as any)?.randomUUID?.() ?? `b-${Date.now()}-${Math.random()}`;
      const r = await apiService.post('/store/admin/points/grant', {
        userIds: [...selected], amount: amountNum, note: note.trim(), batchId,
      });
      const d = (r.data as any)?.data;
      setResult({ granted: d?.granted ?? 0, skipped: d?.skippedAsDuplicate ?? 0, amount: d?.amount ?? amountNum });
      setSelected(new Set()); setAmount(''); setNote(''); setConfirming(false);
      await load();
    } catch (e: any) {
      const d = e?.response?.data;
      setError(d?.detail || d?.error || t('adminStore.points.grantFailed'));
      setConfirming(false);
    } finally { setSubmitting(false); }
  };

  const fmt = (n: number) => n.toLocaleString('de-CH');

  if (loading) return <div style={{ padding: 24, fontSize: 13, color: C.gray }}>{t('adminStore.common.loading')}</div>;

  return (
    <div>
      <p style={{ fontSize: 13, color: C.gray, margin: '0 0 20px', maxWidth: 640, lineHeight: 1.6 }}>
        {t('adminStore.points.intro')}
      </p>

      {result && (
        <div style={{
          padding: '12px 16px', marginBottom: 20, borderRadius: 6,
          background: 'rgba(76,175,125,0.09)', border: '1px solid rgba(76,175,125,0.35)',
          fontSize: 13, color: C.black,
        }}>
          {t('adminStore.points.granted', { count: result.granted, amount: fmt(result.amount) })}
          {result.skipped > 0 && ' ' + t('adminStore.points.skippedDuplicate', { count: result.skipped })}
        </div>
      )}

      <div style={{ display: 'grid', gap: 20, gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', marginBottom: 20 }}>
        <Field label={t('adminStore.points.amountLabel')}>
          <input
            style={INPUT} type="number" step="1" value={amount} placeholder="5000"
            onChange={e => { setAmount(e.target.value); setResult(null); }}
          />
          <div style={{ fontSize: 11, color: C.gray, marginTop: 6 }}>{t('adminStore.points.amountHint')}</div>
        </Field>
        <Field label={t('adminStore.points.noteLabel')}>
          <input
            style={INPUT} value={note} placeholder={t('adminStore.points.notePlaceholder')}
            onChange={e => setNote(e.target.value)}
          />
          <div style={{ fontSize: 11, color: C.gray, marginTop: 6 }}>{t('adminStore.points.noteHint')}</div>
        </Field>
      </div>

      <Field label={t('adminStore.points.membersLabel')}>
        <input
          style={{ ...INPUT, marginBottom: 8 }} value={search}
          placeholder={t('adminStore.points.searchPlaceholder')}
          onChange={e => setSearch(e.target.value)}
        />
        <div style={{ border: BR, borderRadius: 6, maxHeight: 320, overflowY: 'auto', background: C.pureWhite }}>
          <label style={{
            display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px',
            borderBottom: BR, cursor: 'pointer', background: C.surface, position: 'sticky', top: 0,
          }}>
            <input type="checkbox" checked={allFilteredSelected} onChange={toggleAllFiltered} />
            <span style={{ fontSize: 12, fontWeight: 600 }}>
              {t('adminStore.points.selectAll', { count: filtered.length })}
            </span>
          </label>
          {filtered.length === 0 && (
            <div style={{ padding: 16, fontSize: 12, color: C.gray, textAlign: 'center' }}>
              {t('adminStore.points.noMembers')}
            </div>
          )}
          {filtered.map(m => (
            <label key={m.user_id} style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px',
              borderBottom: BR, cursor: 'pointer',
              background: selected.has(m.user_id) ? 'rgba(122,34,46,0.05)' : C.pureWhite,
            }}>
              <input type="checkbox" checked={selected.has(m.user_id)} onChange={() => toggle(m.user_id)} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ fontSize: 13, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {m.name}
                </span>
                {m.email && m.email !== m.name && (
                  <span style={{ fontSize: 11, color: C.gray }}>{m.email}</span>
                )}
              </span>
              <span style={{ fontSize: 12, color: C.gray, flexShrink: 0 }}>
                {t('adminStore.points.balance', { points: fmt(m.balance) })}
              </span>
            </label>
          ))}
        </div>
      </Field>

      {error && <div style={{ color: C.red, fontSize: 12, marginBottom: 12 }}>{error}</div>}

      {/* A grant is hard to unpick by hand, so the total is spelled out and
          confirmed before anything is written. */}
      {confirming ? (
        <div style={{ border: `1px solid ${C.red}`, borderRadius: 6, padding: 16, background: 'rgba(122,34,46,0.04)' }}>
          <div style={{ fontSize: 14, marginBottom: 4 }}>
            {t('adminStore.points.confirmLine', {
              count: selected.size, amount: fmt(amountNum), total: fmt(Math.abs(amountNum) * selected.size),
            })}
          </div>
          <div style={{ fontSize: 12, color: C.gray, marginBottom: 14 }}>
            {amountNum < 0 ? t('adminStore.points.confirmDeduct') : t('adminStore.points.confirmAward')}
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button style={BTN_PRIMARY} disabled={submitting} onClick={submit}>
              {submitting ? t('adminStore.points.granting') : t('adminStore.points.confirmButton')}
            </button>
            <button style={BTN_SECONDARY} disabled={submitting} onClick={() => setConfirming(false)}>
              {t('adminStore.common.cancel')}
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            style={{ ...BTN_PRIMARY, opacity: canSubmit ? 1 : 0.45, cursor: canSubmit ? 'pointer' : 'default' }}
            disabled={!canSubmit}
            onClick={() => { setResult(null); setConfirming(true); }}
          >
            {t('adminStore.points.reviewButton')}
          </button>
          <span style={{ fontSize: 12, color: C.gray }}>
            {t('adminStore.points.selectedCount', { count: selected.size })}
          </span>
        </div>
      )}
    </div>
  );
}

export default function AdminStore() {
  const { t } = useTranslation();
  const { user } = useAppContext();
  const isAdminUser = user?.role === 'admin' || user?.role === 'owner';
  const [tab, setTab] = useState<'shop' | 'events' | 'deals' | 'collectibles' | 'media' | 'points' | 'orders' | 'promos'>('deals');

  // Orders waiting to be processed, for the dot on the ORDERS tab. Called
  // above the access-denied return below, because hooks must run every render.
  const pendingOrders = usePendingOrders();

  if (!isAdminUser) {
    return (
      <div style={{ padding: 48, fontFamily: C.font, textAlign: 'center' }}>
        <p style={{ fontSize: 16, color: C.gray }}>{t('adminStore.accessDenied')}</p>
      </div>
    );
  }

  return (
    <div style={{ padding: 'clamp(20px, 5vw, 48px) clamp(16px, 5vw, 48px) 0', fontFamily: C.font, color: C.black, boxSizing: 'border-box' as const }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <div style={{ marginBottom: '2.5rem', paddingBottom: '2rem', borderBottom: BR }}>
          <div style={RED_LABEL}>{t('adminStore.header.badge')}</div>
          <h1 style={{ fontSize: 'clamp(28px, 3vw, 36px)', fontWeight: 300, lineHeight: 1.15, margin: '6px 0 6px' }}>
            {t('adminStore.header.title')}
          </h1>
          <p style={{ color: C.gray, fontSize: 13, margin: 0 }}>
            {t('adminStore.header.subtitle')}
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 0, borderBottom: BR, marginBottom: 28 }}>
          {([
            { key: 'shop', label: t('adminStore.tabs.shop') },
            { key: 'events', label: t('adminStore.tabs.events') },
            { key: 'deals', label: t('adminStore.tabs.deals') },
            { key: 'collectibles', label: t('adminStore.tabs.collectibles') },
            { key: 'media', label: t('adminStore.tabs.media') },
            { key: 'orders', label: t('adminStore.tabs.orders'), dot: pendingOrders > 0 },
            { key: 'points', label: t('adminStore.tabs.points') },
            { key: 'promos', label: t('adminStore.tabs.promos') },
          ] as const).filter(tabItem => MAIN_SITE_ADMIN || (tabItem.key !== 'shop' && tabItem.key !== 'events')).map(tabItem => (
            <button key={tabItem.key} onClick={() => setTab(tabItem.key)} style={{
              padding: '12px 20px', background: 'none', border: 'none',
              borderBottom: tab === tabItem.key ? `2px solid ${C.black}` : '2px solid transparent',
              fontSize: 12, fontWeight: tab === tabItem.key ? 700 : 500,
              letterSpacing: '0.08em', textTransform: 'uppercase',
              cursor: 'pointer', fontFamily: C.font,
              color: tab === tabItem.key ? C.black : C.gray,
              display: 'inline-flex', alignItems: 'center', gap: 6,
            }}>
              {tabItem.label}
              {/* A dot rather than a number: the count is already on the tab's
                  own table, this only says "something is waiting". */}
              {(tabItem as any).dot && (
                <span style={{
                  width: 6, height: 6, borderRadius: '50%',
                  background: C.red, flexShrink: 0,
                }} />
              )}
            </button>
          ))}
        </div>

        {tab === 'orders' && <OrdersManager />}
        {tab === 'points' && <PointsManager />}
        {MAIN_SITE_ADMIN && tab === 'shop' && <ShopManager />}
        {MAIN_SITE_ADMIN && tab === 'events' && <MainEventsManager />}
        {tab === 'deals' && <DealsManager />}
        {tab === 'collectibles' && <CollectiblesManager />}
        {tab === 'media' && <MediaManager />}
        {tab === 'promos' && <PromoManager />}
      </div>
    </div>
  );
}

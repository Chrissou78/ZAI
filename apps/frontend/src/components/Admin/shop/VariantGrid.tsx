import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import StockDialog from './StockDialog';
import {
  createVariant, deleteVariant, describeError, updateVariant,
  type AdminVariant, type VariantInput,
} from './shopAdminApi';

interface Row {
  key: string;
  id: string | null;
  sku: string;
  label: string;
  lengthCm: string;
  size: string;
  colour: string;
  priceChf: string;
  active: boolean;
  stock: number;
  position: number;
  dirty: boolean;
  busy: boolean;
  error: string | null;
}

const SKU_RE = /^[A-Z0-9-]{2,40}$/;

const fromVariant = (v: AdminVariant): Row => ({
  key: v.id, id: v.id, sku: v.sku, label: v.label,
  lengthCm: v.lengthCm === null ? '' : String(v.lengthCm),
  size: v.size ?? '', colour: v.colour ?? '',
  priceChf: v.priceChf === null ? '' : String(v.priceChf),
  active: v.active, stock: v.stock, position: v.position, dirty: false, busy: false, error: null,
});

interface Props {
  productId: string;
  productName: string;
  variants: AdminVariant[];
  /** The grid keeps its own rows; this tells the manager when stock or rows changed. */
  onChanged: () => void;
}

export default function VariantGrid({ productId, productName, variants, onChanged }: Props) {
  const { t } = useTranslation();
  const [rows, setRows] = useState<Row[]>(() => variants.map(fromVariant));
  const [adjusting, setAdjusting] = useState<Row | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const patch = (key: string, p: Partial<Row>) =>
    setRows(rs => rs.map(r => (r.key === key ? { ...r, ...p } : r)));
  const edit = (key: string, p: Partial<Row>) => patch(key, { ...p, dirty: true, error: null });

  const toInput = (r: Row): VariantInput | string => {
    const sku = r.sku.trim().toUpperCase();
    if (!SKU_RE.test(sku)) return t('adminStore.shop.variants.errors.sku');
    if (!r.label.trim() || r.label.trim().length > 60) return t('adminStore.shop.variants.errors.label');
    let lengthCm: number | null = null;
    if (r.lengthCm.trim() !== '') {
      lengthCm = Number(r.lengthCm);
      if (!Number.isInteger(lengthCm) || lengthCm < 50 || lengthCm > 250) return t('adminStore.shop.variants.errors.length');
    }
    let priceChf: number | null = null;
    if (r.priceChf.trim() !== '') {
      priceChf = Number(r.priceChf);
      if (!Number.isFinite(priceChf) || priceChf < 0 || priceChf > 1_000_000
        || Math.abs(priceChf * 100 - Math.round(priceChf * 100)) > 1e-6) return t('adminStore.shop.variants.errors.price');
    }
    if (r.size.length > 40 || r.colour.length > 40) return t('adminStore.shop.variants.errors.text');
    return {
      sku, label: r.label.trim(), lengthCm,
      size: r.size.trim() || null, colour: r.colour.trim() || null,
      priceChf, position: r.position, active: r.active,
    };
  };

  const save = async (r: Row) => {
    const input = toInput(r);
    if (typeof input === 'string') { patch(r.key, { error: input }); return; }
    patch(r.key, { busy: true, error: null });
    try {
      const saved = r.id ? await updateVariant(r.id, input) : await createVariant(productId, input);
      setRows(rs => rs.map(x => (x.key === r.key ? { ...fromVariant(saved), key: x.key } : x)));
      onChanged();
    } catch (e) {
      patch(r.key, { busy: false, error: describeError(e, t) });
    }
  };

  const remove = async (r: Row) => {
    if (!r.id) { setRows(rs => rs.filter(x => x.key !== r.key)); return; }
    if (!window.confirm(t('adminStore.shop.variants.deleteConfirm', { sku: r.sku }))) return;
    patch(r.key, { busy: true, error: null });
    try {
      const result = await deleteVariant(r.id);
      if (result === 'deactivated') {
        patch(r.key, { busy: false, active: false, dirty: false });
        setNote(t('adminStore.shop.variants.deactivated', { sku: r.sku }));
      } else {
        setRows(rs => rs.filter(x => x.key !== r.key));
        setNote(null);
      }
      onChanged();
    } catch (e) {
      patch(r.key, { busy: false, error: describeError(e, t) });
    }
  };

  const add = () => {
    setRows(rs => [...rs, {
      key: `new-${Date.now()}-${rs.length}`, id: null, sku: '', label: '', lengthCm: '', size: '', colour: '',
      priceChf: '', active: true, stock: 0,
      position: rs.reduce((m, x) => Math.max(m, x.position + 1), 0), dirty: true, busy: false, error: null,
    }]);
  };

  return (
    <div className="sa-vgrid">
      <div className="sa-vhead">
        <span>{t('adminStore.shop.variants.sku')}</span>
        <span>{t('adminStore.shop.variants.label')}</span>
        <span>{t('adminStore.shop.variants.length')}</span>
        <span>{t('adminStore.shop.variants.size')}</span>
        <span>{t('adminStore.shop.variants.colour')}</span>
        <span>{t('adminStore.shop.variants.price')}</span>
        <span>{t('adminStore.shop.variants.active')}</span>
        <span>{t('adminStore.shop.variants.stock')}</span>
        <span />
      </div>
      {rows.length === 0 && <div className="sa-empty">{t('adminStore.shop.variants.empty')}</div>}
      {rows.map(r => (
        <div key={r.key} className={`sa-vrow${r.active ? '' : ' off'}`}>
          <input className="sa-in" aria-label={t('adminStore.shop.variants.sku')} value={r.sku} maxLength={40}
            onChange={e => edit(r.key, { sku: e.target.value.toUpperCase() })} />
          <input className="sa-in" aria-label={t('adminStore.shop.variants.label')} value={r.label} maxLength={60}
            onChange={e => edit(r.key, { label: e.target.value })} />
          <input className="sa-in" aria-label={t('adminStore.shop.variants.length')} inputMode="numeric" value={r.lengthCm}
            onChange={e => edit(r.key, { lengthCm: e.target.value })} />
          <input className="sa-in" aria-label={t('adminStore.shop.variants.size')} value={r.size} maxLength={40}
            onChange={e => edit(r.key, { size: e.target.value })} />
          <input className="sa-in" aria-label={t('adminStore.shop.variants.colour')} value={r.colour} maxLength={40}
            onChange={e => edit(r.key, { colour: e.target.value })} />
          <input className="sa-in" aria-label={t('adminStore.shop.variants.price')} inputMode="decimal" value={r.priceChf}
            placeholder={t('adminStore.shop.variants.priceDefault')} onChange={e => edit(r.key, { priceChf: e.target.value })} />
          <label className="sa-check" title={t('adminStore.shop.variants.active')}>
            <input type="checkbox" checked={r.active} onChange={e => edit(r.key, { active: e.target.checked })} />
          </label>
          <div className="sa-stockcell">
            <b className={r.id && r.stock <= 2 ? (r.stock === 0 ? 'sa-neg' : 'sa-low') : ''}>{r.stock}</b>
            <button type="button" className="sa-btn sa-btn-sm" disabled={!r.id || r.dirty || r.busy}
              title={r.dirty ? t('adminStore.shop.variants.saveFirst') : undefined}
              onClick={() => setAdjusting(r)}>{t('adminStore.shop.variants.adjust')}</button>
          </div>
          <div className="sa-vact">
            {r.dirty && (
              <button type="button" className="sa-btn-primary sa-btn-sm" disabled={r.busy} onClick={() => save(r)}>
                {t('adminStore.shop.variants.save')}
              </button>
            )}
            <button type="button" className="sa-btn sa-btn-sm danger" disabled={r.busy} onClick={() => remove(r)}>
              {t('adminStore.common.remove')}
            </button>
          </div>
          {r.error && <div className="sa-error sa-vrow-err" role="alert">{r.error}</div>}
        </div>
      ))}
      {note && <div className="sa-notice" role="status">{note}</div>}
      <div className="sa-actions sa-left">
        <button type="button" className="sa-btn" onClick={add}>{t('adminStore.shop.variants.add')}</button>
      </div>

      {adjusting && adjusting.id && (
        <StockDialog
          variant={{
            id: adjusting.id, productId, sku: adjusting.sku, label: adjusting.label, lengthCm: null, size: null,
            colour: null, priceChf: null, price: 0, stock: adjusting.stock, position: adjusting.position, active: adjusting.active,
          }}
          productName={productName}
          onClose={() => setAdjusting(null)}
          onAdjusted={(id, stock) => { patch(id, { stock }); onChanged(); }}
        />
      )}
    </div>
  );
}

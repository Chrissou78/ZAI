import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  adjustStock, describeError, fetchMoves, type AdminVariant, type StockMove,
} from './shopAdminApi';

interface Props {
  variant: AdminVariant;
  productName: string;
  onClose: () => void;
  /** Called with the new stock after a successful adjustment. */
  onAdjusted: (variantId: string, stock: number) => void;
}

const MOVES_SHOWN = 20;

export default function StockDialog({ variant, productName, onClose, onAdjusted }: Props) {
  const { t, i18n } = useTranslation();
  const [stock, setStock] = useState(variant.stock);
  const [delta, setDelta] = useState('');
  const [reason, setReason] = useState('');
  const [moves, setMoves] = useState<StockMove[] | null>(null);
  const [movesFailed, setMovesFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMoves = async () => {
    try {
      setMoves((await fetchMoves(variant.id)).slice(0, MOVES_SHOWN));
      setMovesFailed(false);
    } catch { setMovesFailed(true); }
  };
  useEffect(() => { loadMoves(); /* eslint-disable-next-line */ }, [variant.id]);

  const deltaNumber = Number(delta);
  const check = (): string | null => {
    if (delta.trim() === '' || !Number.isInteger(deltaNumber) || deltaNumber === 0 || Math.abs(deltaNumber) > 10000) {
      return t('adminStore.shop.stock.errors.delta');
    }
    if (!reason.trim() || reason.trim().length > 200) return t('adminStore.shop.stock.errors.reason');
    if (stock + deltaNumber < 0) return t('adminStore.shop.errors.belowZero');
    return null;
  };

  const save = async () => {
    const problem = check();
    if (problem) { setError(problem); return; }
    setSaving(true);
    setError(null);
    try {
      const next = await adjustStock(variant.id, deltaNumber, reason.trim());
      setStock(next);
      setDelta('');
      setReason('');
      onAdjusted(variant.id, next);
      await loadMoves();
    } catch (e) {
      setError(describeError(e, t));
    } finally { setSaving(false); }
  };

  const fmt = (iso: string) => new Date(iso).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <div className="sa-ov sa-ov-top" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="sa-dialog sa-dialog-sm" onClick={e => e.stopPropagation()}>
        <div className="sa-dhead">
          <div>
            <div className="sa-dtitle">{t('adminStore.shop.stock.title')}</div>
            <div className="sa-sub">{productName} · {variant.label} · {variant.sku}</div>
          </div>
          <button type="button" className="sa-x" onClick={onClose} aria-label={t('adminStore.common.cancel')}>×</button>
        </div>

        <div className="sa-stockbig">{t('adminStore.shop.stock.current')} <b>{stock}</b></div>

        <div className="sa-two">
          <label className="sa-field">
            <span className="sa-l">{t('adminStore.shop.stock.delta')}</span>
            <input className="sa-in" type="number" step={1} value={delta} onChange={e => setDelta(e.target.value)}
              placeholder="+5 / -1" />
          </label>
          <label className="sa-field">
            <span className="sa-l">{t('adminStore.shop.stock.reason')}</span>
            <input className="sa-in" value={reason} maxLength={200} onChange={e => setReason(e.target.value)}
              placeholder={t('adminStore.shop.stock.reasonPlaceholder')} />
          </label>
        </div>
        {error && <div className="sa-error" role="alert">{error}</div>}
        <div className="sa-actions">
          <button type="button" className="sa-btn" onClick={onClose}>{t('adminStore.shop.stock.close')}</button>
          <button type="button" className="sa-btn-primary" onClick={save} disabled={saving}>
            {saving ? t('adminStore.common.saving') : t('adminStore.shop.stock.apply')}
          </button>
        </div>

        <div className="sa-l sa-mt">{t('adminStore.shop.stock.history')}</div>
        {moves === null && !movesFailed && <div className="sa-empty">{t('adminStore.common.loading')}</div>}
        {movesFailed && <div className="sa-empty">{t('adminStore.shop.stock.historyFailed')}</div>}
        {moves && moves.length === 0 && <div className="sa-empty">{t('adminStore.shop.stock.historyEmpty')}</div>}
        {moves && moves.length > 0 && (
          <table className="sa-moves">
            <tbody>
              {moves.map(m => (
                <tr key={m.id}>
                  <td className={m.delta > 0 ? 'sa-pos' : 'sa-neg'}>{m.delta > 0 ? `+${m.delta}` : m.delta}</td>
                  <td>{m.reason}</td>
                  <td className="sa-dim">{fmt(m.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

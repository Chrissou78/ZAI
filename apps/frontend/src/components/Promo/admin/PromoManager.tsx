import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatPoints, formatPromoDay, PROMO_SHOWN_KEY } from '../promo';
import PromoClaims from './PromoClaims';
import PromoEditor from './PromoEditor';
import PromoStatusBadge from './PromoStatusBadge';
import { type AdminPromo, fetchPromos, removePromo } from './promoAdminApi';
import './promoAdmin.css';

export default function PromoManager() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [promos, setPromos] = useState<AdminPromo[]>([]);
  const [memberCount, setMemberCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [editing, setEditing] = useState<AdminPromo | 'new' | null>(null);
  const [viewing, setViewing] = useState<AdminPromo | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    try {
      const data = await fetchPromos();
      setPromos(data.promos);
      setMemberCount(data.memberCount);
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const remove = async (p: AdminPromo) => {
    if (!window.confirm(t('adminStore.promos.removeConfirm', { title: p.title }))) return;
    setNotice(null);
    try {
      await removePromo(p.id);
      await load();
    } catch {
      setNotice(t('adminStore.promos.removeFailed'));
    }
  };

  /** Lets the admin see the popup again in this tab. It cannot undo a claim. */
  const resetSeen = () => {
    try { sessionStorage.removeItem(PROMO_SHOWN_KEY); } catch { /* storage blocked */ }
    setNotice(t('adminStore.promos.resetSeenDone'));
  };

  const live = promos.filter(p => p.status === 'live').length;

  return (
    <div className="pm-scope">
      <div className="pm-bar">
        <div className="pm-count">{t('adminStore.promos.count', { count: promos.length, live })}</div>
        <div className="pm-bar-actions">
          <button type="button" className="pm-btn" onClick={resetSeen}>{t('adminStore.promos.resetSeen')}</button>
          <button type="button" className="pm-btn-primary" onClick={() => { setNotice(null); setEditing('new'); }}>
            {t('adminStore.promos.new')}
          </button>
        </div>
      </div>

      {notice && <div className="pm-notice" role="status">{notice}</div>}
      {loading && <div className="pm-empty">{t('adminStore.common.loading')}</div>}
      {!loading && loadFailed && <div className="pm-empty">{t('adminStore.promos.loadFailed')}</div>}
      {!loading && !loadFailed && promos.length === 0 && <div className="pm-empty">{t('adminStore.promos.empty')}</div>}

      <div className="pm-list">
        {promos.map(p => (
          <div key={p.id} className={`pm-arow${p.status === 'live' ? ' live' : ''}`} role="button" tabIndex={0}
            onClick={() => setViewing(p)} onKeyDown={e => { if (e.key === 'Enter') setViewing(p); }}>
            <div className="pm-athumb">
              {p.bannerUrl ? <img src={p.bannerUrl} alt="" /> : (
                <svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="#6a6a6a" strokeWidth="1.3" aria-hidden="true">
                  <rect x="1.8" y="3" width="12.4" height="10" /><path d="M1.8 10.5l3.4-3 2.6 2.3 2.8-3 3.6 3.7" />
                </svg>
              )}
            </div>
            <div className="pm-ainfo">
              <div className="pm-aname">{p.title}<PromoStatusBadge status={p.status} /></div>
              <div className="pm-ameta">
                {t('adminStore.promos.window', { start: formatPromoDay(p.startsOn, lang), end: formatPromoDay(p.endsOn, lang) })}
                {' · '}{t('adminStore.promos.pointsEach', { points: formatPoints(p.points, lang) })}
              </div>
            </div>
            <div className="pm-aclaims"><b>{formatPoints(p.claimCount, lang)}</b><span>{t('adminStore.promos.claimed')}</span></div>
            <div className="pm-aactions" onClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
              <button type="button" className="pm-btn" onClick={() => { setNotice(null); setEditing(p); }}>{t('adminStore.promos.edit')}</button>
              <button type="button" className="pm-btn danger" onClick={() => remove(p)}>{t('adminStore.promos.remove')}</button>
            </div>
          </div>
        ))}
      </div>

      <div className="pm-hint">{t('adminStore.promos.hint')}</div>

      {editing && (
        <PromoEditor
          promo={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}
      {viewing && (
        <PromoClaims
          promo={viewing}
          memberCount={memberCount}
          onClose={() => setViewing(null)}
          onEdit={() => { const p = viewing; setViewing(null); setEditing(p); }}
        />
      )}
    </div>
  );
}

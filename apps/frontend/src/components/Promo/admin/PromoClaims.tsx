import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatPoints, formatPromoDay, localeFor } from '../promo';
import PromoStatusBadge from './PromoStatusBadge';
import { type AdminPromo, fetchClaims, type PromoClaim } from './promoAdminApi';

interface Props {
  promo: AdminPromo;
  memberCount: number;
  onClose: () => void;
  onEdit: () => void;
}

export default function PromoClaims({ promo, memberCount, onClose, onEdit }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [claims, setClaims] = useState<PromoClaim[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchClaims(promo.id)
      .then(rows => { if (!cancelled) setClaims(rows); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [promo.id]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (claims || []).filter(c => !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q));
  }, [claims, query]);

  const rate = memberCount ? Math.round((promo.claimCount / memberCount) * 1000) / 10 : 0;
  const eyebrow = promo.status === 'ended'
    ? t('adminStore.promos.endedOn', { date: formatPromoDay(promo.endsOn, lang) })
    : t(`adminStore.promos.status.${promo.status}`);
  const stat = (value: string, label: string) => (
    <div className="pc-s"><div className="pc-s-v">{value}</div><div className="pc-s-l">{label}</div></div>
  );

  return (
    <div className="pm-ov open" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="pm-dlg wide" role="dialog" aria-modal="true" aria-labelledby="pc-dialog-title">
        <div className="pm-dlg-h">
          <div>
            <div className="pm-dlg-eyebrow">{eyebrow}</div>
            <div className="pm-dlg-t" id="pc-dialog-title">{promo.title} <PromoStatusBadge status={promo.status} /></div>
          </div>
          <button type="button" className="pm-dlg-x" onClick={onClose} aria-label={t('adminStore.promos.claims.done')}>×</button>
        </div>

        <div className="pm-dlg-b">
          <div className="pc-top">
            {promo.bannerUrl && <img src={promo.bannerUrl} alt="" />}
            <div className="pc-top-t">
              {promo.message || t('adminStore.promos.claims.noText')}<br />
              <b>{t('adminStore.promos.window', { start: formatPromoDay(promo.startsOn, lang), end: formatPromoDay(promo.endsOn, lang) })}</b>
              {' · '}{t('adminStore.promos.claims.pointsPerMember', { points: formatPoints(promo.points, lang) })}
            </div>
          </div>

          <div className="pc-stats">
            {stat(formatPoints(promo.claimCount, lang), t('adminStore.promos.claims.statClaimed'))}
            {stat(formatPoints(promo.pointsGiven, lang), t('adminStore.promos.claims.statPointsGiven'))}
            {stat(`${rate.toLocaleString(localeFor(lang))}%`, t('adminStore.promos.claims.statOfMembers'))}
            {stat(promo.status === 'scheduled' ? '–' : formatPoints(promo.points, lang), t('adminStore.promos.claims.statEach'))}
          </div>

          <div className="pc-head">
            <div className="pm-sub">{t('adminStore.promos.claims.who')}</div>
            <input className="pm-in pc-search" value={query} placeholder={t('adminStore.promos.claims.search')}
              onChange={e => setQuery(e.target.value)} />
          </div>

          <div className="pc-table-wrap">
            <table className="pc-table">
              <thead>
                <tr>
                  <th>{t('adminStore.promos.claims.member')}</th>
                  <th>{t('adminStore.promos.claims.email')}</th>
                  <th>{t('adminStore.promos.claims.date')}</th>
                  <th className="r">{t('adminStore.promos.claims.points')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c, i) => (
                  <tr key={`${c.email}-${c.claimedAt}-${i}`}>
                    <td className="m">{c.name}</td>
                    <td className="e">{c.email}</td>
                    <td>{new Date(c.claimedAt).toLocaleDateString(localeFor(lang), { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                    <td className="r">+{formatPoints(c.points, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {failed && <div className="pc-empty show">{t('adminStore.promos.claims.loadFailed')}</div>}
          {!failed && claims === null && <div className="pc-empty show">{t('adminStore.common.loading')}</div>}
          {!failed && claims !== null && rows.length === 0 && (
            <div className="pc-empty show">
              {claims.length === 0 ? t('adminStore.promos.claims.none') : t('adminStore.promos.claims.noMatch')}
            </div>
          )}
        </div>

        <div className="pm-dlg-f">
          <div style={{ flex: 1 }} />
          <button type="button" className="pm-btn" onClick={onEdit}>{t('adminStore.promos.claims.edit')}</button>
          <button type="button" className="pm-btn-primary" onClick={onClose}>{t('adminStore.promos.claims.done')}</button>
        </div>
      </div>
    </div>
  );
}

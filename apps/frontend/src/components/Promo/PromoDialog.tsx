import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { apiService } from '../../services/api';
import { formatPoints, formatPromoDay, POINTS_UPDATED_EVENT, type Promo } from './promo';
import './promo.css';

interface ClaimResult { claimed: boolean; points: number; balance: number }

interface Props {
  promo: Promo;
  /** Admin preview: Accept shows the confirmation but claims nothing. */
  preview?: boolean;
  onClose: () => void;
}

/**
 * The promo popup: the offer, then the confirmation with the new balance.
 * Closing (×, backdrop, Escape) records nothing, so the offer returns on the
 * member's next visit.
 */
export default function PromoDialog({ promo, preview = false, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [stage, setStage] = useState<'offer' | 'done'>('offer');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const [balance, setBalance] = useState<number | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  const accept = async () => {
    if (preview) { setStage('done'); return; }
    setBusy(true);
    setError(null);
    try {
      const r = await apiService.post<ClaimResult>(`/store/promos/${encodeURIComponent(promo.id)}/claim`);
      const data = r.data?.data;
      if (!r.data?.success || !data) throw new Error('claim failed');
      setBalance(data.balance);
      setStage('done');
      window.dispatchEvent(new Event(POINTS_UPDATED_EVENT));
    } catch (err: any) {
      const code = err?.response?.data?.error;
      if (code === 'not_live' || code === 'not_found') {
        setGone(true);
        setError(t('promo.errors.gone'));
      } else {
        setError(t('promo.errors.failed'));
      }
    } finally {
      setBusy(false);
    }
  };

  const windowText = t('promo.window', {
    start: formatPromoDay(promo.startsOn, lang),
    end: formatPromoDay(promo.endsOn, lang),
  });

  return (
    <div className="pr-overlay open" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="pr-modal" role="dialog" aria-modal="true" aria-labelledby="pr-dialog-title">
        <button type="button" className="pr-close" onClick={onClose} aria-label={t('promo.close')}>×</button>

        {stage === 'offer' ? (
          <>
            <div className={promo.bannerUrl ? 'pr-banner' : 'pr-banner pr-banner-empty'}>
              {promo.bannerUrl ? (
                <img src={promo.bannerUrl} alt="" />
              ) : (
                <svg width="40" height="40" viewBox="0 0 16 16" fill="#7A222E" aria-hidden="true">
                  <path d="M8 1l2 4.3 4.7.6-3.4 3.3.8 4.8L8 11.7 3.9 14l.8-4.8L1.3 5.9 6 5.3z" />
                </svg>
              )}
            </div>
            <div className="pr-body">
              <div className="pr-window">
                {preview ? `${t('promo.previewPrefix')} · ` : ''}{windowText}
              </div>
              <div className="pr-title" id="pr-dialog-title">{promo.title}</div>
              {promo.message && <p className="pr-text">{promo.message}</p>}
              <div className="pr-gift">
                <div className="pr-gift-v">
                  +{formatPoints(promo.points, lang)}<em>{t('promo.pointsUnit')}</em>
                </div>
                <div className="pr-gift-s">{t('promo.giftHint')}</div>
              </div>
              {error && <div className="pr-error" role="alert">{error}</div>}
            </div>
            <div className="pr-foot">
              {gone ? (
                <button type="button" className="pr-accept" onClick={onClose}>{t('promo.close')}</button>
              ) : (
                <button type="button" className="pr-accept" onClick={accept} disabled={busy}>
                  {busy ? t('promo.accepting') : t('promo.accept')}
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="pr-done">
              <div className="pr-ring">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#7A222E" strokeWidth="1.5" aria-hidden="true">
                  <path d="M4 12.5l5.5 5.5L20 7" />
                </svg>
              </div>
              <div className="pr-done-t" id="pr-dialog-title">
                {preview ? t('promo.previewDoneTitle') : t('promo.doneTitle')}
              </div>
              <div className="pr-done-s">{preview ? t('promo.previewDoneText') : t('promo.doneText')}</div>
              <div className="pr-done-b">
                {preview ? `+${formatPoints(promo.points, lang)}` : formatPoints(balance ?? 0, lang)}
              </div>
              <div className="pr-done-bl">
                {preview ? t('promo.previewBalanceLabel') : t('promo.balanceLabel')}
              </div>
            </div>
            <div className="pr-foot">
              <button type="button" className="pr-accept" onClick={onClose}>{t('promo.back')}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

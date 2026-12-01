import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import PromoDialog from '../PromoDialog';
import { formatPoints, formatPromoDay, promoStatus, zurichToday } from '../promo';
import { type AdminPromo, savePromo, serverError, uploadBanner } from './promoAdminApi';

const QUICK_POINTS = [100, 250, 500, 1000];
const MAX_POINTS = 100_000;

interface Props {
  /** null = a new promo */
  promo: AdminPromo | null;
  onClose: () => void;
  onSaved: () => void;
}

export default function PromoEditor({ promo, onClose, onSaved }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const today = zurichToday();
  const [title, setTitle] = useState(promo?.title ?? '');
  const [message, setMessage] = useState(promo?.message ?? '');
  const [startsOn, setStartsOn] = useState(promo?.startsOn ?? today);
  const [endsOn, setEndsOn] = useState(promo?.endsOn ?? today);
  const [points, setPoints] = useState(String(promo?.points ?? 250));
  const [bannerUrl, setBannerUrl] = useState(promo?.bannerUrl ?? '');
  const [bannerName, setBannerName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  // Stable, so the dialog's effect does not re-run on every render.
  const closePreview = useCallback(() => setPreviewing(false), []);

  const pointsNumber = Number(points);
  const status = promoStatus({ startsOn, endsOn }, today);
  const claimCount = promo?.claimCount ?? 0;

  /** Same checks as the server, so the admin sees them before saving. */
  const check = (): string | null => {
    if (!title.trim()) return t('adminStore.promos.form.errors.titleRequired');
    if (!startsOn || !endsOn) return t('adminStore.promos.form.errors.datesRequired');
    if (endsOn < startsOn) return t('adminStore.promos.form.errors.endBeforeStart');
    if (!Number.isInteger(pointsNumber) || pointsNumber < 1 || pointsNumber > MAX_POINTS) {
      return t('adminStore.promos.form.errors.points');
    }
    return null;
  };

  const save = async () => {
    const problem = check();
    if (problem) { setError(problem); return; }
    setSaving(true);
    setError(null);
    try {
      await savePromo(promo?.id ?? null, {
        title: title.trim(), message: message.trim(), startsOn, endsOn, points: pointsNumber, bannerUrl,
      });
      onSaved();
    } catch (err) {
      setError(serverError(err) || t('adminStore.promos.form.errors.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const preview = () => {
    if (!title.trim()) { setError(t('adminStore.promos.form.errors.titleRequired')); return; }
    setError(null);
    setPreviewing(true);
  };

  const pickBanner = async (file: File) => {
    setError(null);
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      setError(t('adminStore.dealForm.imageUploadTypeError'));
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError(t('adminStore.dealForm.imageUploadSizeError'));
      return;
    }
    setUploading(true);
    try {
      const dataUri = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('read failed'));
        reader.readAsDataURL(file);
      });
      setBannerUrl(await uploadBanner(dataUri));
      setBannerName(file.name);
    } catch (err) {
      setError(serverError(err) || t('adminStore.dealForm.imageUploadFailed'));
    } finally {
      setUploading(false);
    }
  };

  const note = status === 'live'
    ? [t('adminStore.promos.form.noteLiveLead'), t('adminStore.promos.form.noteLive', { n: formatPoints(claimCount, lang) })]
    : status === 'scheduled'
      ? [t('adminStore.promos.form.noteScheduledLead'), t('adminStore.promos.form.noteScheduled', { date: formatPromoDay(startsOn, lang) })]
      : [t('adminStore.promos.form.noteEndedLead', { date: formatPromoDay(endsOn, lang) }), t('adminStore.promos.form.noteEnded', { n: formatPoints(claimCount, lang) })];

  return (
    <>
      <div className="pm-ov open" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
        <div className="pm-dlg" role="dialog" aria-modal="true" aria-labelledby="pm-editor-title">
          <div className="pm-dlg-h">
            <div className="pm-dlg-t" id="pm-editor-title">
              {promo ? t('adminStore.promos.form.editTitle') : t('adminStore.promos.form.newTitle')}
            </div>
            <button type="button" className="pm-dlg-x" onClick={onClose} aria-label={t('adminStore.promos.form.cancel')}>×</button>
          </div>

          <div className="pm-dlg-b">
            <div className="pm-row">
              <label className="pm-l" htmlFor="pm-title">{t('adminStore.promos.form.title')}</label>
              <input id="pm-title" className="pm-in" maxLength={60} value={title}
                placeholder={t('adminStore.promos.form.titlePlaceholder')}
                onChange={e => setTitle(e.target.value)} autoFocus />
            </div>

            <div className="pm-row">
              <label className="pm-l" htmlFor="pm-text">{t('adminStore.promos.form.message')}</label>
              <textarea id="pm-text" className="pm-ta" maxLength={400} value={message}
                placeholder={t('adminStore.promos.form.messagePlaceholder')}
                onChange={e => setMessage(e.target.value)} />
            </div>

            <div className="pm-row pm-two">
              <div>
                <label className="pm-l" htmlFor="pm-start">{t('adminStore.promos.form.starts')}</label>
                <input id="pm-start" type="date" className="pm-in" value={startsOn} onChange={e => setStartsOn(e.target.value)} />
              </div>
              <div>
                <label className="pm-l" htmlFor="pm-end">{t('adminStore.promos.form.ends')}</label>
                <input id="pm-end" type="date" className="pm-in" value={endsOn} onChange={e => setEndsOn(e.target.value)} />
              </div>
            </div>

            <div className="pm-row">
              <label className="pm-l" htmlFor="pm-points">
                {t('adminStore.promos.form.points')} <span>{t('adminStore.promos.form.pointsHint')}</span>
              </label>
              <div className="pm-pts-row">
                <input id="pm-points" type="number" className="pm-in" min={1} max={MAX_POINTS} step={1}
                  value={points} onChange={e => setPoints(e.target.value)} />
                <div className="pm-quick">
                  {QUICK_POINTS.map(v => (
                    <button key={v} type="button" className={`pm-chip${pointsNumber === v ? ' on' : ''}`}
                      onClick={() => setPoints(String(v))}>
                      {formatPoints(v, lang)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pm-row">
              <label className="pm-l">
                {t('adminStore.promos.form.banner')} <span>{t('adminStore.promos.form.bannerHint')}</span>
              </label>
              <div className="pm-drop" role="button" tabIndex={0}
                onClick={() => !uploading && fileInput.current?.click()}
                onKeyDown={e => { if (e.key === 'Enter' && !uploading) fileInput.current?.click(); }}>
                {bannerUrl ? (
                  <div className="pm-prev">
                    <img src={bannerUrl} alt="" />
                    <div className="pm-prev-x" role="button" aria-label={t('adminStore.promos.form.removeBanner')}
                      onClick={e => { e.stopPropagation(); setBannerUrl(''); setBannerName(''); }}>×</div>
                    {bannerName && <div className="pm-prev-n">{bannerName}</div>}
                  </div>
                ) : (
                  <div className="pm-drop-empty">
                    <div className="pm-drop-i">
                      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="#0a0a0a" strokeWidth="1.4" aria-hidden="true">
                        <rect x="1.8" y="3" width="12.4" height="10" /><path d="M1.8 10.5l3.4-3 2.6 2.3 2.8-3 3.6 3.7" /><circle cx="5.6" cy="6.2" r="1.1" />
                      </svg>
                    </div>
                    <div className="pm-drop-t">
                      {uploading ? t('adminStore.promos.form.uploading') : t('adminStore.promos.form.uploadBanner')}
                    </div>
                    <div className="pm-drop-s">{t('adminStore.promos.form.uploadHint')}</div>
                  </div>
                )}
              </div>
              <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }}
                onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) pickBanner(f); }} />
            </div>

            <div className="pm-status-note"><b>{note[0]}</b> {note[1]}</div>
            {error && <div className="pm-form-error" role="alert">{error}</div>}
          </div>

          <div className="pm-dlg-f">
            <button type="button" className="pm-btn" onClick={preview}>{t('adminStore.promos.form.preview')}</button>
            <div style={{ flex: 1 }} />
            <button type="button" className="pm-btn" onClick={onClose}>{t('adminStore.promos.form.cancel')}</button>
            <button type="button" className="pm-btn-primary" onClick={save} disabled={saving || uploading}>
              {saving ? t('adminStore.promos.form.saving') : t('adminStore.promos.form.save')}
            </button>
          </div>
        </div>
      </div>

      {previewing && (
        <PromoDialog
          preview
          promo={{
            id: promo?.id ?? 'preview', title: title.trim(), message: message.trim(),
            startsOn, endsOn, points: Number.isFinite(pointsNumber) ? pointsNumber : 0, bannerUrl,
          }}
          onClose={closePreview}
        />
      )}
    </>
  );
}

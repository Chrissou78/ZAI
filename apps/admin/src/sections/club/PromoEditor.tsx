import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Dialog } from '../../ui/Dialog'
import { Field } from '../../ui/Field'
import { readAsDataUri } from '../main/shopApi'
import { imageProblem } from './dealUtil'
import PromoPreview from './PromoPreview'
import { errorText } from '../../lib/errors'
import { savePromo, uploadBanner, type AdminPromo } from './promoApi'
import { formatPoints, formatPromoDay, promoStatus, zurichToday } from './promoUtil'
import './store.css'
import './promos.css'

const QUICK_POINTS = [100, 250, 500, 1000]
export const MAX_POINTS = 100_000

/** What the editor checks before saving: the same rules as the server, so the admin sees them first. */
export function promoProblem(f: { title: string; startsOn: string; endsOn: string; points: number }): string | null {
  if (!f.title.trim()) return 'titleRequired'
  if (!f.startsOn || !f.endsOn) return 'datesRequired'
  if (f.endsOn < f.startsOn) return 'endBeforeStart'
  if (!Number.isInteger(f.points) || f.points < 1 || f.points > MAX_POINTS) return 'points'
  return null
}

export default function PromoEditor({
  promo,
  onClose,
  onSaved,
}: {
  /** null = a new promo */
  promo: AdminPromo | null
  onClose: () => void
  onSaved: () => void
}) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const today = zurichToday()
  const [title, setTitle] = useState(promo?.title ?? '')
  const [message, setMessage] = useState(promo?.message ?? '')
  const [startsOn, setStartsOn] = useState(promo?.startsOn ?? today)
  const [endsOn, setEndsOn] = useState(promo?.endsOn ?? today)
  const [points, setPoints] = useState(String(promo?.points ?? 250))
  const [bannerUrl, setBannerUrl] = useState(promo?.bannerUrl ?? '')
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [previewing, setPreviewing] = useState(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const pointsNumber = Number(points)
  const status = promoStatus({ startsOn, endsOn }, today)
  const claimCount = promo?.claimCount ?? 0

  const save = async () => {
    const problem = promoProblem({ title, startsOn, endsOn, points: pointsNumber })
    if (problem) {
      setError(t(`adminStore.promos.form.errors.${problem}`))
      return
    }
    setSaving(true)
    setError(null)
    try {
      // The text goes out exactly as typed (only trimmed at the ends), as the club does.
      await savePromo(promo?.id ?? null, { title: title.trim(), message: message.trim(), startsOn, endsOn, points: pointsNumber, bannerUrl })
      onSaved()
    } catch (err) {
      if (mounted.current) setError(errorText(err, t, 'adminStore.promos.form.errors.saveFailed'))
    } finally {
      if (mounted.current) setSaving(false)
    }
  }

  const preview = () => {
    if (!title.trim()) {
      setError(t('adminStore.promos.form.errors.titleRequired'))
      return
    }
    setError(null)
    setPreviewing(true)
  }

  const pickBanner = async (file: File) => {
    setError(null)
    const problem = imageProblem(file)
    if (problem) {
      setError(t(`adminStore.dealForm.${problem}`))
      return
    }
    setUploading(true)
    try {
      const url = await uploadBanner(await readAsDataUri(file))
      if (mounted.current) setBannerUrl(url)
    } catch (err) {
      if (mounted.current) setError(errorText(err, t, 'adminStore.dealForm.imageUploadFailed'))
    } finally {
      if (mounted.current) setUploading(false)
    }
  }

  const note =
    status === 'live'
      ? [t('adminStore.promos.form.noteLiveLead'), t('adminStore.promos.form.noteLive', { n: formatPoints(claimCount, lang) })]
      : status === 'scheduled'
        ? [t('adminStore.promos.form.noteScheduledLead'), t('adminStore.promos.form.noteScheduled', { date: formatPromoDay(startsOn, lang) })]
        : [t('adminStore.promos.form.noteEndedLead', { date: formatPromoDay(endsOn, lang) }), t('adminStore.promos.form.noteEnded', { n: formatPoints(claimCount, lang) })]

  return (
    <>
      <Dialog
        wide
        title={promo ? t('adminStore.promos.form.editTitle') : t('adminStore.promos.form.newTitle')}
        onClose={onClose}
        footer={
          <>
            <button type="button" className="btn" onClick={preview}>
              {t('adminStore.promos.form.preview')}
            </button>
            {error && (
              <p className="s-error s-foot-msg" role="alert" style={{ textAlign: 'right' }}>
                {error}
              </p>
            )}
            <span style={{ flex: 1 }} />
            <button type="button" className="btn" onClick={onClose}>
              {t('adminStore.promos.form.cancel')}
            </button>
            <button type="button" className="btn btn--primary" onClick={save} disabled={saving || uploading}>
              {saving ? t('adminStore.promos.form.saving') : t('adminStore.promos.form.save')}
            </button>
          </>
        }
      >
        <div className="s-stack">
          <Field label={t('adminStore.promos.form.title')}>
            <input maxLength={60} value={title} placeholder={t('adminStore.promos.form.titlePlaceholder')} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <Field label={t('adminStore.promos.form.message')}>
            <textarea maxLength={400} value={message} placeholder={t('adminStore.promos.form.messagePlaceholder')} onChange={(e) => setMessage(e.target.value)} />
          </Field>

          <div className="s-grid2">
            <Field label={t('adminStore.promos.form.starts')}>
              <input type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
            </Field>
            <Field label={t('adminStore.promos.form.ends')}>
              <input type="date" value={endsOn} onChange={(e) => setEndsOn(e.target.value)} />
            </Field>
          </div>

          <div>
            <Field label={t('adminStore.promos.form.points')} hint={t('adminStore.promos.form.pointsHint')}>
              <input type="number" min={1} max={MAX_POINTS} step={1} value={points} onChange={(e) => setPoints(e.target.value)} />
            </Field>
            <div className="p-quick" role="group" aria-label={t('adminStore.promos.form.points')}>
              {QUICK_POINTS.map((v) => (
                <button key={v} type="button" className="p-chip" aria-pressed={pointsNumber === v} onClick={() => setPoints(String(v))}>
                  {formatPoints(v, lang)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="field__label">{t('adminStore.promos.form.banner')}</div>
            <p className="field__hint" style={{ marginBottom: 8 }}>
              {t('adminStore.promos.form.bannerHint')}
            </p>
            <div className="s-inline">
              <span className="btn s-upload" aria-disabled={uploading || undefined} style={uploading ? { opacity: 0.6 } : undefined}>
                {uploading ? t('adminStore.promos.form.uploading') : t('adminStore.promos.form.uploadBanner')}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={uploading}
                  aria-label={t('adminStore.promos.form.uploadBanner')}
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    e.target.value = ''
                    if (f) void pickBanner(f)
                  }}
                />
              </span>
              {bannerUrl && (
                <button type="button" className="btn btn--sm" onClick={() => setBannerUrl('')}>
                  {t('adminStore.promos.form.removeBanner')}
                </button>
              )}
              <span className="s-dim">{t('adminStore.promos.form.uploadHint')}</span>
            </div>
            {bannerUrl && <img className="p-banner" src={bannerUrl} alt="" />}
          </div>

          <p className="s-note">
            <strong>{note[0]}</strong> {note[1]}
          </p>
        </div>
      </Dialog>

      {previewing && (
        <PromoPreview
          promo={{
            id: promo?.id ?? 'preview',
            title: title.trim(),
            message: message.trim(),
            startsOn,
            endsOn,
            points: Number.isFinite(pointsNumber) ? pointsNumber : 0,
            bannerUrl,
          }}
          onClose={() => setPreviewing(false)}
        />
      )}
    </>
  )
}

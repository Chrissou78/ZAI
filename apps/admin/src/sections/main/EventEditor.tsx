import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { DateTimeField } from '../../ui/DateTimeField'
import { Dialog } from '../../ui/Dialog'
import { Field } from '../../ui/Field'
import { ImageField } from './ImageField'
import { EVENT_TIERS, eventsError, saveEvent, type AdminEvent } from './eventsApi'
import { EVENT_PLACEMENTS, eventPlacement, placementToFlags, priceFields, type EventPlacement } from './eventUtil'
import '../content/content.css'
import './main.css'

const GALLERY_MAX = 4

/** An ISO instant as the local "YYYY-MM-DDTHH:mm" the date-time field works with. */
const toLocalInput = (iso: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

interface Draft {
  placement: EventPlacement
  title: string
  date: string
  endDate: string
  location: string
  tag: string
  tier: string
  maxAttendees: string
  paid: boolean
  price: string
  discount: string
  description: string
  program: string
  image: string
  gallery: string[]
}

const toDraft = (e: AdminEvent | null): Draft => ({
  placement: e ? eventPlacement(e) : 'both',
  title: e?.title ?? '',
  date: toLocalInput(e?.date ?? null),
  endDate: toLocalInput(e?.end_date ?? null),
  location: e?.location ?? '',
  tag: e?.tag ?? 'community',
  tier: e?.tier && (EVENT_TIERS as string[]).includes(e.tier) ? e.tier : 'all',
  maxAttendees: String(e?.max_attendees ?? 0),
  paid: (e?.price_chf ?? 0) > 0,
  price: e && e.price_chf > 0 ? String(e.price_chf) : '',
  discount: e?.discount_price_chf != null ? String(e.discount_price_chf) : '',
  description: e?.description ?? '',
  program: e?.program ?? '',
  image: e?.image_url ?? '',
  gallery: e?.gallery ?? [],
})

const IMAGE_RE = /^(https:\/\/|\/)\S+$/

export function EventEditor({ event, onClose, onSaved }: { event: AdminEvent | null; onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation()
  const L = (k: string, o?: Record<string, unknown>) => String(t(`adminStore.events.${k}`, o ?? {}))
  const [d, setD] = useState<Draft>(() => toDraft(event))
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [galleryBusy, setGalleryBusy] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }))

  const save = async () => {
    const start = new Date(d.date)
    const end = d.endDate ? new Date(d.endDate) : null
    const max = Number(d.maxAttendees)
    const extras = d.gallery.map((u) => u.trim()).filter(Boolean)
    if (!d.title.trim()) return setError(L('errors.title'))
    if (!d.date || Number.isNaN(start.getTime())) return setError(L('errors.date'))
    if (end && (Number.isNaN(end.getTime()) || end < start)) return setError(L('errors.endDate'))
    if (!Number.isInteger(max) || max < 0) return setError(L('errors.max'))
    const price = priceFields(d.paid, d.price, d.discount)
    if (!price.ok) return setError(L(`errors.${price.problem}`))
    if ([d.image.trim(), ...extras].some((u) => u && !IMAGE_RE.test(u))) return setError(L('errors.image'))
    setSaving(true)
    setError(null)
    try {
      await saveEvent(event?.id ?? null, {
        ...placementToFlags(d.placement),
        title: d.title.trim(),
        date: start.toISOString(),
        end_date: end ? end.toISOString() : null,
        location: d.location.trim(),
        tag: d.tag.trim() || 'community',
        tier: d.tier,
        max_attendees: max,
        ...price.value,
        description: d.description.trim(),
        program: d.program
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .join('\n'),
        image_url: d.image.trim(),
        gallery: extras,
      })
      onSaved()
    } catch (e) {
      setError(eventsError(e, t))
      setSaving(false)
    }
  }

  return (
    <Dialog
      wide
      title={event ? L('editTitle') : L('newTitle')}
      onClose={() => {
        if (!saving) onClose()
      }}
      footer={
        <>
          {error && (
            <p className="m-error m-foot-msg" role="alert">
              {error}
            </p>
          )}
          <button type="button" className="btn" onClick={onClose} disabled={saving}>
            {t('adminStore.common.cancel')}
          </button>
          <button type="button" className="btn btn--primary" onClick={save} disabled={saving || uploading || galleryBusy > 0}>
            {saving ? t('adminStore.common.saving') : event ? t('adminStore.common.update') : t('adminStore.common.create')}
          </button>
        </>
      }
    >
      <div className="m-stack">
        <fieldset className="c-main">
          <legend>{L('placement.label')}</legend>
          <div className="c-place m-place4" role="radiogroup" aria-label={L('placement.label')}>
            {EVENT_PLACEMENTS.map((p) => (
              <label key={p} className="c-place__opt">
                <input type="radio" name="event-placement" value={p} checked={d.placement === p} onChange={() => set({ placement: p })} />
                <span>{L(`placement.${p}`)}</span>
              </label>
            ))}
          </div>
          {d.placement === 'hidden' && <p className="m-note">{L('placement.hiddenHint')}</p>}
        </fieldset>

        <Field label={L('fields.title')}>
          <input value={d.title} maxLength={200} onChange={(e) => set({ title: e.target.value })} />
        </Field>
        <div className="m-grid2">
          <Field label={L('fields.start')}>
            <DateTimeField value={d.date} onChange={(v) => set({ date: v })} />
          </Field>
          <Field label={L('fields.end')} hint={L('fields.endHint')}>
            <DateTimeField value={d.endDate} onChange={(v) => set({ endDate: v })} />
          </Field>
          <Field label={L('fields.location')}>
            <input value={d.location} maxLength={300} onChange={(e) => set({ location: e.target.value })} />
          </Field>
          <Field label={L('fields.tag')}>
            <input value={d.tag} maxLength={40} onChange={(e) => set({ tag: e.target.value })} />
          </Field>
          <Field label={L('fields.tier')} hint={L('fields.tierHint')}>
            <select value={d.tier} onChange={(e) => set({ tier: e.target.value })}>
              {EVENT_TIERS.map((k) => (
                <option key={k} value={k}>
                  {L(`tiers.${k}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={L('fields.maxAttendees')}>
            <input inputMode="numeric" value={d.maxAttendees} onChange={(e) => set({ maxAttendees: e.target.value })} />
          </Field>
        </div>

        <fieldset className="c-main">
          <legend>{L('price.label')}</legend>
          <div className="c-place m-place2" role="radiogroup" aria-label={L('price.label')}>
            {(['free', 'paid'] as const).map((k) => (
              <label key={k} className="c-place__opt">
                <input type="radio" name="event-price" value={k} checked={d.paid === (k === 'paid')} onChange={() => set({ paid: k === 'paid' })} />
                <span>{L(`price.${k}`)}</span>
              </label>
            ))}
          </div>
          {d.paid && (
            <div className="m-grid2 m-price">
              <Field label={L('price.price')}>
                <input inputMode="decimal" value={d.price} onChange={(e) => set({ price: e.target.value })} placeholder="120" />
              </Field>
              <Field label={L('price.discount')} hint={L('price.discountHint')}>
                <input inputMode="decimal" value={d.discount} onChange={(e) => set({ discount: e.target.value })} />
              </Field>
            </div>
          )}
        </fieldset>

        <Field label={L('fields.description')} hint={L('fields.descriptionHint')}>
          <textarea value={d.description} maxLength={10000} rows={6} onChange={(e) => set({ description: e.target.value })} />
        </Field>
        <Field label={L('fields.program')} hint={L('fields.programHint')}>
          <textarea value={d.program} maxLength={5000} rows={4} onChange={(e) => set({ program: e.target.value })} />
        </Field>

        <div className="m-imglist">
          <ImageField label={L('fields.image')} value={d.image} placeholder="https://..." onChange={(u) => set({ image: u })} onError={setError} onBusy={setUploading} />
          {d.gallery.map((u, i) => (
            <ImageField
              key={i}
              label={L('fields.imageN', { n: i + 2 })}
              value={u}
              onChange={(v) => setD((x) => ({ ...x, gallery: x.gallery.map((g, j) => (j === i ? v : g)) }))}
              onError={setError}
              onBusy={(b) => setGalleryBusy((n) => n + (b ? 1 : -1))}
              onRemove={() => setD((x) => ({ ...x, gallery: x.gallery.filter((_, j) => j !== i) }))}
            />
          ))}
          {d.gallery.length < GALLERY_MAX && (
            <button type="button" className="btn btn--sm" onClick={() => setD((x) => ({ ...x, gallery: [...x.gallery, ''] }))}>
              {L('fields.addImage', { n: d.gallery.length + 2, max: GALLERY_MAX + 1 })}
            </button>
          )}
        </div>
      </div>
    </Dialog>
  )
}

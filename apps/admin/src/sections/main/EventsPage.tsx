import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { DateTimeField } from '../../ui/DateTimeField'
import { Dialog } from '../../ui/Dialog'
import { EmptyState } from '../../ui/EmptyState'
import { Field } from '../../ui/Field'
import { LoadError } from '../../ui/LoadError'
import { PageHeader } from '../../ui/PageHeader'
import { Table } from '../../ui/Table'
import { useToast } from '../../ui/Toast'
import { ImageField } from './ImageField'
import { describeError, fetchMainEvents, saveMainEvent, type MainEvent } from './shopApi'
import './main.css'

/** An ISO instant as the local value a datetime-local input wants. */
const toLocalInput = (iso: string) => {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

interface Draft {
  id: string | null
  title: string
  date: string
  location: string
  tag: string
  description: string
  image_url: string
  tier: string
  max_attendees: string
  show_on_main: boolean
}

const emptyDraft = (): Draft => ({
  id: null,
  title: '',
  date: '',
  location: '',
  tag: 'community',
  description: '',
  image_url: '',
  tier: 'all',
  max_attendees: '0',
  show_on_main: true,
})

const toDraft = (e: MainEvent): Draft => ({
  id: e.id,
  title: e.title,
  date: toLocalInput(e.date),
  location: e.location ?? '',
  tag: e.tag ?? 'community',
  description: e.description ?? '',
  image_url: e.image_url ?? '',
  tier: e.tier ?? 'all',
  max_attendees: String(e.max_attendees ?? 0),
  show_on_main: e.show_on_main,
})

export default function EventsPage() {
  const { t, i18n } = useTranslation()
  const toast = useToast()
  const [events, setEvents] = useState<MainEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoadFailed(false)
    try {
      setEvents(await fetchMainEvents())
    } catch {
      setLoadFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const fmt = (iso: string) => new Date(iso).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' })

  const toggle = async (e: MainEvent) => {
    const next = !e.show_on_main
    setEvents((list) => list.map((x) => (x.id === e.id ? { ...x, show_on_main: next } : x)))
    try {
      await saveMainEvent(e.id, { show_on_main: next })
    } catch (err) {
      setEvents((list) => list.map((x) => (x.id === e.id ? { ...x, show_on_main: e.show_on_main } : x)))
      toast(describeError(err, t), 'error')
    }
  }

  const set = (p: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...p } : d))

  const save = async () => {
    if (!draft) return
    const date = new Date(draft.date)
    const max = Number(draft.max_attendees)
    if (!draft.title.trim()) return setError(t('adminStore.mainSite.events.errors.title'))
    if (!draft.date || Number.isNaN(date.getTime())) return setError(t('adminStore.mainSite.events.errors.date'))
    if (!Number.isInteger(max) || max < 0) return setError(t('adminStore.mainSite.events.errors.max'))
    if (draft.image_url.trim() && !/^(https:\/\/|\/)\S+$/.test(draft.image_url.trim())) {
      return setError(t('adminStore.mainSite.events.errors.image'))
    }
    setSaving(true)
    setError(null)
    try {
      await saveMainEvent(draft.id, {
        title: draft.title.trim(),
        date: date.toISOString(),
        location: draft.location.trim(),
        tag: draft.tag.trim() || 'community',
        description: draft.description.trim(),
        image_url: draft.image_url.trim(),
        tier: draft.tier.trim() || 'all',
        max_attendees: max,
        show_on_main: draft.show_on_main,
      })
      setDraft(null)
      toast(t('admin.app.saved'))
      load()
    } catch (e) {
      setError(describeError(e, t))
    } finally {
      setSaving(false)
    }
  }

  const ready = !loading && !loadFailed

  return (
    <>
      <PageHeader
        eyebrow={t('admin.nav.mainSite')}
        title={t('admin.nav.events')}
        actions={
          ready && (
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                setError(null)
                setDraft(emptyDraft())
              }}
            >
              {t('adminStore.mainSite.events.new')}
            </button>
          )
        }
      />

      {loading && (
        <p className="m-dim" role="status">
          {t('adminStore.common.loading')}
        </p>
      )}
      {!loading && loadFailed && <LoadError onRetry={load} message={t('adminStore.mainSite.events.loadFailed')} />}
      {ready && events.length === 0 && <EmptyState title={t('adminStore.mainSite.events.empty')} />}

      {ready && events.length > 0 && (
        <>
          <p className="m-count" style={{ marginBottom: 12 }}>
            {t('adminStore.mainSite.events.count', { count: events.length, shown: events.filter((e) => e.show_on_main).length })}
          </p>
          <Table
            maxHeight="none"
            rows={events}
            rowKey={(e) => e.id}
            columns={[
              {
                key: 'title',
                header: t('adminStore.mainSite.events.fields.title'),
                render: (e) => (
                  <>
                    <div className="m-pname">{e.title}</div>
                    <div className="m-pmeta">
                      {fmt(e.date)}
                      {e.location ? ` · ${e.location}` : ''}
                    </div>
                  </>
                ),
              },
              {
                key: 'show',
                header: t('adminStore.mainSite.show'),
                nowrap: true,
                render: (e) => (
                  <label className="m-erow-check">
                    <input type="checkbox" checked={e.show_on_main} onChange={() => toggle(e)} />
                    {t('adminStore.mainSite.show')}
                  </label>
                ),
              },
              {
                key: 'edit',
                header: <span className="visually-hidden">{t('adminStore.common.edit')}</span>,
                align: 'right',
                width: 80,
                render: (e) => (
                  <button
                    type="button"
                    className="btn btn--sm"
                    onClick={() => {
                      setError(null)
                      setDraft(toDraft(e))
                    }}
                  >
                    {t('adminStore.common.edit')}
                  </button>
                ),
              },
            ]}
          />
          <p className="m-hint">{t('adminStore.mainSite.events.hint')}</p>
        </>
      )}

      {draft && (
        <Dialog
          title={draft.id ? t('adminStore.mainSite.events.editTitle') : t('adminStore.mainSite.events.newTitle')}
          onClose={() => setDraft(null)}
          footer={
            <>
              {error && (
                <p className="m-error m-foot-msg" role="alert">
                  {error}
                </p>
              )}
              <button type="button" className="btn" onClick={() => setDraft(null)}>
                {t('adminStore.common.cancel')}
              </button>
              <button type="button" className="btn btn--primary" onClick={save} disabled={saving || uploading}>
                {saving ? t('adminStore.common.saving') : draft.id ? t('adminStore.common.update') : t('adminStore.common.create')}
              </button>
            </>
          }
        >
          <div className="m-stack">
            <Field label={t('adminStore.mainSite.events.fields.title')}>
              <input value={draft.title} maxLength={200} onChange={(e) => set({ title: e.target.value })} />
            </Field>
            <div className="m-grid2">
              <Field label={t('adminStore.mainSite.events.fields.date')}>
                <DateTimeField value={draft.date} onChange={(v) => set({ date: v })} />
              </Field>
              <Field label={t('adminStore.mainSite.events.fields.location')}>
                <input value={draft.location} maxLength={300} onChange={(e) => set({ location: e.target.value })} />
              </Field>
              <Field label={t('adminStore.mainSite.events.fields.tag')}>
                <input value={draft.tag} maxLength={40} onChange={(e) => set({ tag: e.target.value })} />
              </Field>
              <Field label={t('adminStore.mainSite.events.fields.maxAttendees')}>
                <input inputMode="numeric" value={draft.max_attendees} onChange={(e) => set({ max_attendees: e.target.value })} />
              </Field>
            </div>
            <Field label={t('adminStore.mainSite.events.fields.description')} hint={t('adminStore.mainSite.events.descriptionHelp')}>
              <textarea value={draft.description} maxLength={5000} onChange={(e) => set({ description: e.target.value })} />
            </Field>
            <ImageField
              label={t('adminStore.mainSite.events.fields.image')}
              value={draft.image_url}
              placeholder="https://..."
              onChange={(u) => set({ image_url: u })}
              onError={setError}
              onBusy={setUploading}
            />
            <label className="m-check">
              <input type="checkbox" checked={draft.show_on_main} onChange={(e) => set({ show_on_main: e.target.checked })} />
              {t('adminStore.mainSite.show')}
            </label>
          </div>
        </Dialog>
      )}
    </>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge, type Tone } from '../../ui/Badge'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { EmptyState } from '../../ui/EmptyState'
import { LoadError } from '../../ui/LoadError'
import { PageHeader } from '../../ui/PageHeader'
import { Table } from '../../ui/Table'
import { useToast } from '../../ui/Toast'
import { EventAttendees } from './EventAttendees'
import { EventEditor } from './EventEditor'
import { deleteEvent, eventsError, fetchEvents, importFromEngage, type AdminEvent } from './eventsApi'
import { attendeeCount, eventPlacement, eventWhen, type EventPlacement } from './eventUtil'
import './main.css'

type Filter = 'upcoming' | 'past' | 'all'
const FILTERS: Filter[] = ['upcoming', 'past', 'all']
const PLACE_TONE: Record<EventPlacement, Tone> = { club: 'accent', main: 'accent', both: 'ok', hidden: 'muted' }

const isPast = (e: Pick<AdminEvent, 'date' | 'end_date'>, now = Date.now()) => new Date(e.end_date ?? e.date).getTime() < now

export default function EventsPage() {
  const { t, i18n } = useTranslation()
  const L = (k: string, o?: Record<string, unknown>) => String(t(`adminStore.events.${k}`, o ?? {}))
  const toast = useToast()
  const [events, setEvents] = useState<AdminEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [filter, setFilter] = useState<Filter>('upcoming')
  const [editing, setEditing] = useState<AdminEvent | 'new' | null>(null)
  const [attendeesOf, setAttendeesOf] = useState<AdminEvent | null>(null)
  const [deleting, setDeleting] = useState<AdminEvent | null>(null)
  const [importing, setImporting] = useState(false)

  const load = useCallback(async () => {
    setLoadFailed(false)
    try {
      setEvents(await fetchEvents())
    } catch {
      setLoadFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const chf = (n: number) => new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'CHF', maximumFractionDigits: 2 }).format(n)
  const when = (e: AdminEvent) => eventWhen(e.date, e.end_date, i18n.language)

  const runImport = async () => {
    try {
      const r = await importFromEngage()
      setImporting(false)
      toast(L('import.done', { imported: r.imported, skipped: r.skipped, attendees: r.attendees }))
      load()
    } catch (e) {
      setImporting(false)
      toast(eventsError(e, t), 'error')
    }
  }

  const runDelete = async (e: AdminEvent) => {
    try {
      await deleteEvent(e.id)
      toast(L('delete.done'))
    } catch (err) {
      toast(eventsError(err, t), 'error')
    }
    setDeleting(null)
    load()
  }

  const ready = !loading && !loadFailed
  const shown = events
    .filter((e) => filter === 'all' || (filter === 'past') === isPast(e))
    // Upcoming: soonest first. Past and all: most recent first (the server's order).
    .sort((a, b) => (filter === 'upcoming' ? a.date.localeCompare(b.date) : 0))

  return (
    <>
      <PageHeader
        eyebrow={t('admin.nav.content')}
        title={t('admin.nav.events')}
        subtitle={L('subtitle')}
        actions={
          ready && (
            <>
              <button type="button" className="btn" onClick={() => setImporting(true)}>
                {L('import.button')}
              </button>
              <button type="button" className="btn btn--primary" onClick={() => setEditing('new')}>
                {L('new')}
              </button>
            </>
          )
        }
      />

      {loading && (
        <p className="m-dim" role="status">
          {t('adminStore.common.loading')}
        </p>
      )}
      {!loading && loadFailed && <LoadError onRetry={load} message={L('loadFailed')} />}

      {ready && (
        <div className="m-bar">
          <p className="m-count">{L('count', { count: shown.length })}</p>
          <div className="m-chips" role="tablist" aria-label={L('filterLabel')}>
            {FILTERS.map((f) => (
              <button key={f} type="button" role="tab" aria-selected={filter === f} className="m-chip" onClick={() => setFilter(f)}>
                {L(`filters.${f}`)}
              </button>
            ))}
          </div>
        </div>
      )}
      {ready && shown.length === 0 && <EmptyState title={L('empty')} />}

      {ready && shown.length > 0 && (
        <Table
          maxHeight="none"
          rows={shown}
          rowKey={(e) => e.id}
          columns={[
            {
              key: 'title',
              header: L('fields.title'),
              render: (e) => (
                <>
                  <div className="m-pname">{e.title}</div>
                  <div className="m-pmeta">
                    {when(e)}
                    {e.location ? ` · ${e.location}` : ''}
                  </div>
                </>
              ),
            },
            {
              key: 'place',
              header: L('placement.label'),
              nowrap: true,
              render: (e) => {
                const p = eventPlacement(e)
                return <Badge tone={PLACE_TONE[p]}>{L(`placement.badge.${p}`)}</Badge>
              },
            },
            {
              key: 'price',
              header: L('price.label'),
              nowrap: true,
              render: (e) =>
                e.price_chf > 0 ? (
                  <span>
                    {e.discount_price_chf != null ? (
                      <>
                        <s className="m-dim">{chf(e.price_chf)}</s> {chf(e.discount_price_chf)}
                      </>
                    ) : (
                      chf(e.price_chf)
                    )}
                  </span>
                ) : (
                  <Badge tone="ok">{L('price.free')}</Badge>
                ),
            },
            {
              key: 'tier',
              header: L('fields.tierShort'),
              nowrap: true,
              render: (e) => (e.tier && e.tier !== 'all' ? L(`tiers.${e.tier}`) : <span className="m-dim">{L('tiers.all')}</span>),
            },
            {
              key: 'attendees',
              header: L('attendees.label'),
              nowrap: true,
              render: (e) => (
                <button type="button" className="btn btn--sm" onClick={() => setAttendeesOf(e)} aria-label={L('attendees.open', { title: e.title })}>
                  {attendeeCount(e.attendees, e.max_attendees)}
                </button>
              ),
            },
            {
              key: 'edit',
              header: <span className="visually-hidden">{t('adminStore.common.edit')}</span>,
              align: 'right',
              nowrap: true,
              render: (e) => (
                <span className="m-rowactions">
                  <button type="button" className="btn btn--sm" onClick={() => setEditing(e)}>
                    {t('adminStore.common.edit')}
                  </button>
                  <button type="button" className="btn btn--sm m-delete" onClick={() => setDeleting(e)} aria-label={L('delete.open', { title: e.title })}>
                    {L('delete.button')}
                  </button>
                </span>
              ),
            },
          ]}
        />
      )}

      {editing && (
        <EventEditor
          event={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            toast(t('admin.app.saved'))
            load()
          }}
        />
      )}

      {attendeesOf && (
        <EventAttendees
          event={attendeesOf}
          onClose={() => setAttendeesOf(null)}
          onChanged={(count) => setEvents((list) => list.map((x) => (x.id === attendeesOf.id ? { ...x, attendees: count } : x)))}
        />
      )}

      {deleting && (
        <ConfirmDialog
          danger
          title={L('delete.title')}
          body={
            <div className="m-stack">
              <p>
                <strong>{deleting.title}</strong>
                <br />
                {when(deleting)}
              </p>
              <p>{L('delete.body')}</p>
              {deleting.attendees > 0 && <p>{L('delete.attendees', { n: deleting.attendees })}</p>}
              {deleting.imported_from === 'engage' && <p>{L('delete.engage')}</p>}
            </div>
          }
          confirmLabel={L('delete.confirm')}
          onConfirm={() => runDelete(deleting)}
          onCancel={() => setDeleting(null)}
        />
      )}

      {importing && (
        <ConfirmDialog
          title={L('import.title')}
          body={<p>{L('import.body')}</p>}
          confirmLabel={L('import.confirm')}
          onConfirm={runImport}
          onCancel={() => setImporting(false)}
        />
      )}
    </>
  )
}

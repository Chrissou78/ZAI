import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '../../ui/Badge'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { Dialog } from '../../ui/Dialog'
import { EmptyState } from '../../ui/EmptyState'
import { Field } from '../../ui/Field'
import { LoadError } from '../../ui/LoadError'
import { useToast } from '../../ui/Toast'
import { addAttendee, eventsError, fetchAttendees, fetchMembers, removeAttendee, type AdminEvent, type Attendee, type Member } from './eventsApi'
import { attendeeCount, attendeesCsv, csvFileName } from './eventUtil'
import '../club/store.css'
import './main.css'

/** The people registered for one event: list, export, remove, add by hand. */
export function EventAttendees({ event, onClose, onChanged }: { event: AdminEvent; onClose: () => void; onChanged: (count: number) => void }) {
  const { t, i18n } = useTranslation()
  const L = (k: string, o?: Record<string, unknown>) => String(t(`adminStore.events.attendees.${k}`, o ?? {}))
  const toast = useToast()
  const [rows, setRows] = useState<Attendee[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [removing, setRemoving] = useState<Attendee | null>(null)
  const [adding, setAdding] = useState(false)

  const load = useCallback(async () => {
    setLoadError(null)
    try {
      const list = await fetchAttendees(event.id)
      setRows(list)
      onChanged(list.length)
    } catch (e) {
      setLoadError(eventsError(e, t, 'adminStore.events.attendees.loadFailed'))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.id, t])

  useEffect(() => {
    load()
  }, [load])

  const when = (iso: string | null) =>
    iso ? new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso)) : '—'
  const chf = (n: number) => new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'CHF' }).format(n)

  const exportCsv = () => {
    if (!rows) return
    const csv = attendeesCsv(rows, [L('csv.name'), L('csv.email'), L('csv.registered'), L('csv.paid')])
    // A BOM so Excel reads accents correctly.
    const blob = new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = csvFileName(event.title)
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  const confirmRemove = async () => {
    if (!removing) return
    try {
      const r = await removeAttendee(event.id, removing.userId)
      setRemoving(null)
      toast(r.paid ? L('removedPaid') : L('removed'))
      load()
    } catch (e) {
      setRemoving(null)
      toast(eventsError(e, t), 'error')
    }
  }

  const full = event.max_attendees > 0 && (rows?.length ?? 0) >= event.max_attendees

  return (
    <>
      <Dialog
        wide
        title={L('title', { title: event.title })}
        onClose={onClose}
        footer={
          <button type="button" className="btn" onClick={onClose}>
            {t('adminStore.events.close')}
          </button>
        }
      >
        <div className="m-bar">
          <p className="m-count">
            {rows ? L('count', { count: rows.length, shown: attendeeCount(rows.length, event.max_attendees) }) : ''}
            {full && (
              <>
                {' '}
                <Badge tone="warn">{L('full')}</Badge>
              </>
            )}
          </p>
          <div className="m-actions">
            <button type="button" className="btn btn--sm" onClick={exportCsv} disabled={!rows || rows.length === 0}>
              {L('export')}
            </button>
            <button type="button" className="btn btn--sm btn--primary" onClick={() => setAdding(true)}>
              {L('add')}
            </button>
          </div>
        </div>

        {rows === null && !loadError && (
          <p className="m-dim" role="status">
            {t('adminStore.common.loading')}
          </p>
        )}
        {loadError && <LoadError onRetry={load} message={loadError} />}
        {rows && rows.length === 0 && <EmptyState title={L('empty')} />}
        {rows && rows.length > 0 && (
          <div className="m-tablewrap">
            <table className="m-atable">
              <thead>
                <tr>
                  <th scope="col">{L('csv.name')}</th>
                  <th scope="col">{L('csv.registered')}</th>
                  <th scope="col">{L('csv.paid')}</th>
                  <th scope="col">
                    <span className="visually-hidden">{L('remove')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.userId}>
                    <td>
                      <div className="m-pname">{r.name || r.email || r.userId}</div>
                      {r.email && (
                        <a className="m-pmeta" href={`mailto:${r.email}`}>
                          {r.email}
                        </a>
                      )}
                      {r.addedBy && (
                        <div>
                          <Badge tone="muted">{L('addedByTeam')}</Badge>
                        </div>
                      )}
                    </td>
                    <td className="m-nowrap">{when(r.registeredAt)}</td>
                    <td className="m-nowrap">{r.amountPaid > 0 ? chf(r.amountPaid) : '—'}</td>
                    <td className="m-right">
                      <button type="button" className="btn btn--sm" onClick={() => setRemoving(r)}>
                        {L('remove')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Dialog>

      {removing && (
        <ConfirmDialog
          danger
          title={L('removeTitle')}
          body={
            <>
              <p>{L('removeBody', { name: removing.name || removing.email || removing.userId })}</p>
              {removing.amountPaid > 0 && <p className="m-note">{L('removePaid', { amount: chf(removing.amountPaid) })}</p>}
            </>
          }
          confirmLabel={L('remove')}
          onConfirm={confirmRemove}
          onCancel={() => setRemoving(null)}
        />
      )}

      {adding && (
        <AddAttendeeDialog
          event={event}
          taken={new Set((rows ?? []).map((r) => r.userId))}
          full={full}
          onClose={() => setAdding(false)}
          onAdded={() => {
            setAdding(false)
            toast(L('added'))
            load()
          }}
        />
      )}
    </>
  )
}

/** Pick one zai member and register them for the event. */
function AddAttendeeDialog({
  event,
  taken,
  full,
  onClose,
  onAdded,
}: {
  event: AdminEvent
  taken: Set<string>
  full: boolean
  onClose: () => void
  onAdded: () => void
}) {
  const { t } = useTranslation()
  const L = (k: string) => t(`adminStore.events.attendees.${k}`)
  const [members, setMembers] = useState<Member[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [picked, setPicked] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoadError(null)
    setMembers(null)
    try {
      setMembers(await fetchMembers())
    } catch (e) {
      setLoadError(eventsError(e, t, 'adminStore.events.errors.membersUnavailable'))
    }
  }, [t])

  useEffect(() => {
    load()
  }, [load])

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (members ?? []).filter((m) => !taken.has(m.userId) && (!q || m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q)))
  }, [members, search, taken])
  const choice = shown.find((m) => m.userId === picked) ?? null

  const save = async () => {
    if (!choice) return
    setSaving(true)
    setError(null)
    try {
      await addAttendee(event.id, choice.userId)
      onAdded()
    } catch (e) {
      setError(eventsError(e, t))
      setSaving(false)
    }
  }

  return (
    <Dialog
      title={L('addTitle')}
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
          <button type="button" className="btn btn--primary" onClick={save} disabled={!choice || saving} aria-busy={saving || undefined}>
            {L('addConfirm')}
          </button>
        </>
      }
    >
      <p className="m-dim" style={{ marginBottom: 14 }}>
        {L('addIntro')}
      </p>
      {full && <p className="m-note" style={{ marginBottom: 14 }}>{L('addFull')}</p>}
      <Field label={L('search')}>
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} data-autofocus="" />
      </Field>
      <div style={{ marginTop: 12 }}>
        {members === null && !loadError && (
          <p className="m-dim" role="status">
            {t('adminStore.common.loading')}
          </p>
        )}
        {loadError && <LoadError onRetry={load} message={loadError} />}
        {members !== null && (
          <div className="s-members" role="radiogroup" aria-label={L('members')}>
            {shown.length === 0 && (
              <p className="m-dim" style={{ padding: 16, textAlign: 'center' }}>
                {L('noMatch')}
              </p>
            )}
            {shown.map((m) => (
              <label key={m.userId} className={`s-member${choice?.userId === m.userId ? ' s-member--on' : ''}`}>
                <input type="radio" name="new-attendee" checked={choice?.userId === m.userId} onChange={() => setPicked(m.userId)} />
                <span className="s-member__text">
                  <span className="s-member__name">{m.name}</span>
                  {m.email && m.email !== m.name && <span className="s-member__mail">{m.email}</span>}
                </span>
              </label>
            ))}
          </div>
        )}
      </div>
    </Dialog>
  )
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '../../ui/Badge'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { Dialog } from '../../ui/Dialog'
import { Field } from '../../ui/Field'
import { LockIcon } from '../../ui/icons'
import { LoadError } from '../../ui/LoadError'
import { PageHeader } from '../../ui/PageHeader'
import { Table } from '../../ui/Table'
import { useToast } from '../../ui/Toast'
import {
  addAdmin,
  adminsError,
  fetchAdmins,
  fetchCandidates,
  filterCandidates,
  removeAdmin,
  removePending,
  type AdminRow,
  type AdminsData,
  type Candidate,
  type PendingRow,
} from './adminsApi'
import '../club/store.css'

/*
 * Who may use this admin. Everyone listed signs in with their zai (WalletTwo) account;
 * any admin adds another by picking a zai member, and only the owner takes the role away.
 */
export default function AdminsPage() {
  const { t, i18n } = useTranslation()
  const toast = useToast()
  const [data, setData] = useState<AdminsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<AdminRow | null>(null)
  const [dropping, setDropping] = useState<PendingRow | null>(null)
  const seq = useRef(0)

  const load = useCallback(async () => {
    const mine = ++seq.current
    setLoading(true)
    setFailed(false)
    try {
      const d = await fetchAdmins()
      if (mine === seq.current) setData(d)
    } catch {
      if (mine === seq.current) setFailed(true)
    } finally {
      if (mine === seq.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(i18n.language, { dateStyle: 'medium' }) : '—')
  const canRemove = data?.canRemove === true

  /** Never rejects: the confirm dialog closes and a failure is shown as a toast. */
  const confirmRemove = async () => {
    if (!removing) return
    try {
      await removeAdmin(removing.userId)
      toast(t('admin.admins.removed', { name: removing.name }))
      await load()
    } catch (e) {
      toast(adminsError(e, t), 'error')
    } finally {
      setRemoving(null)
    }
  }

  const confirmDrop = async () => {
    if (!dropping) return
    try {
      await removePending(dropping.email)
      toast(t('admin.admins.pendingRemoved'))
      await load()
    } catch (e) {
      toast(adminsError(e, t), 'error')
    } finally {
      setDropping(null)
    }
  }

  const fixedNote = (
    <span className="s-dim" title={t('admin.admins.fixedHint')} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <LockIcon size={14} />
      {t('admin.admins.fixed')}
    </span>
  )

  return (
    <>
      <PageHeader
        eyebrow={t('admin.nav.system')}
        title={t('admin.nav.admins')}
        subtitle={t('admin.admins.subtitle')}
        actions={
          data && (
            <button type="button" className="btn btn--primary" onClick={() => setAdding(true)}>
              {t('admin.admins.add')}
            </button>
          )
        }
      />

      {loading && !data && (
        <p className="s-dim" role="status">
          {t('admin.app.loading')}
        </p>
      )}
      {!loading && failed && <LoadError onRetry={load} message={t('admin.admins.loadFailed')} />}

      {data && !failed && (
        <>
          <Table
            maxHeight="none"
            rows={data.admins}
            rowKey={(a) => a.userId}
            columns={[
              {
                key: 'name',
                header: t('admin.admins.name'),
                render: (a) => (
                  <>
                    {a.name}
                    {a.you && <span className="s-dim">{` (${t('admin.admins.you')})`}</span>}
                  </>
                ),
              },
              { key: 'email', header: t('admin.admins.email'), render: (a) => (a.email && a.email !== a.name ? a.email : '—') },
              {
                key: 'role',
                header: t('admin.admins.role'),
                nowrap: true,
                render: (a) =>
                  a.role === 'owner' ? <Badge tone="accent">{t('admin.admins.roleOwner')}</Badge> : <Badge tone="muted">{t('admin.admins.roleAdmin')}</Badge>,
              },
              { key: 'since', header: t('admin.admins.since'), nowrap: true, render: (a) => day(a.since) },
              {
                key: 'actions',
                header: <span className="visually-hidden">{t('admin.admins.actions')}</span>,
                align: 'right',
                nowrap: true,
                render: (a) => {
                  if (a.role === 'owner') return null
                  if (a.fixed) return fixedNote
                  if (!canRemove) return null
                  return (
                    <button type="button" className="btn btn--sm" onClick={() => setRemoving(a)} aria-label={t('admin.admins.removeNamed', { name: a.name })}>
                      {t('admin.admins.remove')}
                    </button>
                  )
                },
              },
            ]}
          />

          {data.pending.length > 0 && (
            <section className="s-section" aria-labelledby="admins-pending-title">
              <h2 id="admins-pending-title">{t('admin.admins.pendingTitle')}</h2>
              <p className="s-dim">{t('admin.admins.pendingHint')}</p>
              <Table
                maxHeight="none"
                rows={data.pending}
                rowKey={(p) => p.email}
                columns={[
                  { key: 'email', header: t('admin.admins.email'), render: (p) => p.email },
                  { key: 'since', header: t('admin.admins.since'), nowrap: true, render: (p) => day(p.since) },
                  {
                    key: 'actions',
                    header: <span className="visually-hidden">{t('admin.admins.actions')}</span>,
                    align: 'right',
                    nowrap: true,
                    render: (p) => {
                      if (p.fixed) return fixedNote
                      if (!canRemove) return null
                      return (
                        <button type="button" className="btn btn--sm" onClick={() => setDropping(p)} aria-label={t('admin.admins.removeNamed', { name: p.email })}>
                          {t('admin.admins.remove')}
                        </button>
                      )
                    },
                  },
                ]}
              />
            </section>
          )}
        </>
      )}

      {adding && (
        <AddAdminDialog
          onClose={() => setAdding(false)}
          onAdded={(row) => {
            setAdding(false)
            toast(t('admin.admins.added', { name: row.name }))
            load()
          }}
        />
      )}

      {removing && (
        <ConfirmDialog
          danger
          title={t('admin.admins.removeTitle')}
          body={<p>{t('admin.admins.removeBody', { name: removing.name })}</p>}
          confirmLabel={t('admin.admins.remove')}
          onConfirm={confirmRemove}
          onCancel={() => setRemoving(null)}
        />
      )}

      {dropping && (
        <ConfirmDialog
          danger
          title={t('admin.admins.pendingRemoveTitle')}
          body={<p>{t('admin.admins.pendingRemoveBody', { email: dropping.email })}</p>}
          confirmLabel={t('admin.admins.remove')}
          onConfirm={confirmDrop}
          onCancel={() => setDropping(null)}
        />
      )}
    </>
  )
}

/** Pick one zai member and make them an admin. */
function AddAdminDialog({ onClose, onAdded }: { onClose: () => void; onAdded: (row: AdminRow) => void }) {
  const { t } = useTranslation()
  const [members, setMembers] = useState<Candidate[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [picked, setPicked] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoadError(null)
    setMembers(null)
    try {
      setMembers(await fetchCandidates())
    } catch (e) {
      setLoadError(adminsError(e, t))
    }
  }, [t])

  useEffect(() => {
    load()
  }, [load])

  const shown = useMemo(() => filterCandidates(members ?? [], search), [members, search])
  // A member filtered out of view is no longer the choice: what is submitted is always visible.
  const choice = shown.find((m) => m.userId === picked) ?? null

  const save = async () => {
    if (!choice) return
    setSaving(true)
    setError(null)
    try {
      onAdded(await addAdmin(choice.userId))
    } catch (e) {
      setError(adminsError(e, t))
      setSaving(false)
    }
  }

  return (
    <Dialog
      title={t('admin.admins.addTitle')}
      onClose={() => {
        if (!saving) onClose()
      }}
      footer={
        <>
          {error && (
            <p className="s-error s-foot-msg" role="alert">
              {error}
            </p>
          )}
          <button type="button" className="btn" onClick={onClose} disabled={saving}>
            {t('admin.app.cancel')}
          </button>
          <button type="button" className="btn btn--primary" onClick={save} disabled={!choice || saving} aria-busy={saving || undefined}>
            {t('admin.admins.addConfirm')}
          </button>
        </>
      }
    >
      <p className="s-dim" style={{ marginBottom: 14 }}>
        {t('admin.admins.addIntro')}
      </p>
      <Field label={t('admin.admins.search')}>
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} data-autofocus="" />
      </Field>

      <div style={{ marginTop: 12 }}>
        {members === null && !loadError && (
          <p className="s-dim" role="status">
            {t('admin.app.loading')}
          </p>
        )}
        {loadError && <LoadError onRetry={load} message={loadError} />}
        {members !== null && (
          <div className="s-members" role="radiogroup" aria-label={t('admin.admins.members')}>
            {shown.length === 0 && (
              <p className="s-dim" style={{ padding: 16, textAlign: 'center' }}>
                {t('admin.admins.noMatch')}
              </p>
            )}
            {shown.map((m) => (
              <label key={m.userId} className={`s-member${choice?.userId === m.userId ? ' s-member--on' : ''}`}>
                <input type="radio" name="new-admin" checked={choice?.userId === m.userId} onChange={() => setPicked(m.userId)} />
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

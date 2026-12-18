import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { errorText } from '../../lib/errors'
import { mainAsset } from '../../lib/mainAsset'
import { Badge } from '../../ui/Badge'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { EmptyState } from '../../ui/EmptyState'
import { LoadError } from '../../ui/LoadError'
import { PageHeader } from '../../ui/PageHeader'
import { Table } from '../../ui/Table'
import { useToast } from '../../ui/Toast'
import StoryEditor from './StoryEditor'
import { archiveStory, fetchStories, type Story } from './storiesApi'
import { filterStories, isScheduled, placementOf, type StoryFilter } from './storyUtil'
import '../club/store.css'
import './content.css'

const FILTERS: StoryFilter[] = ['all', 'main', 'club']

export default function StoriesPage() {
  const { t, i18n } = useTranslation()
  const toast = useToast()
  const [stories, setStories] = useState<Story[]>([])
  const [mainSiteFields, setMainSiteFields] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [editing, setEditing] = useState<Story | 'new' | null>(null)
  const [removing, setRemoving] = useState<Story | null>(null)
  const [filter, setFilter] = useState<StoryFilter>('all')
  const seq = useRef(0)

  /** Only the latest load may write state, so a slow older answer never overwrites a newer list. */
  const load = useCallback(async (quiet = false) => {
    const mine = ++seq.current
    if (!quiet) {
      setLoading(true)
      setLoadFailed(false)
    }
    try {
      const data = await fetchStories()
      if (mine === seq.current) {
        setStories(data.stories)
        setMainSiteFields(data.mainSiteFields)
      }
    } catch {
      if (mine === seq.current && !quiet) setLoadFailed(true)
    } finally {
      if (mine === seq.current && !quiet) setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const remove = async () => {
    const s = removing
    if (!s) return
    try {
      await archiveStory(s.id)
      toast(t('adminStore.stories.removed'))
      load(true)
    } catch (e) {
      toast(errorText(e, t, 'admin.errors.removeFailed'), 'error')
    } finally {
      setRemoving(null)
    }
  }

  const ready = !loading && !loadFailed
  // Without the main-site columns there is nothing to filter by.
  const active: StoryFilter = mainSiteFields ? filter : 'all'
  const visible = filterStories(stories, active)
  const date = (iso: string) => new Date(iso).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <>
      <PageHeader
        eyebrow={t('admin.nav.content')}
        title={t('admin.nav.stories')}
        actions={
          ready && (
            <button type="button" className="btn btn--primary" onClick={() => setEditing('new')}>
              {t('adminStore.list.newStory')}
            </button>
          )
        }
      />

      {loading && (
        <p className="s-dim" role="status">
          {t('adminStore.common.loading')}
        </p>
      )}
      {!loading && loadFailed && <LoadError onRetry={() => load()} message={t('adminStore.stories.loadFailed')} />}
      {ready && stories.length === 0 && <EmptyState title={t('adminStore.list.noStories')} />}

      {ready && stories.length > 0 && (
        <>
          <div className="s-bar">
            <p className="s-count">{t('adminStore.list.storiesCount', { count: visible.length })}</p>
            {mainSiteFields && (
              <div className="s-chips" role="group" aria-label={t('adminStore.stories.filterLabel')}>
                {FILTERS.map((f) => (
                  <button key={f} type="button" className="c-chip" aria-pressed={active === f} onClick={() => setFilter(f)}>
                    {t(`adminStore.stories.filters.${f}`)}
                  </button>
                ))}
              </div>
            )}
          </div>
          <Table
            maxHeight="none"
            rows={visible}
            rowKey={(s) => s.id}
            empty={t('adminStore.list.noStories')}
            columns={[
              {
                key: 'story',
                header: t('adminStore.mediaForm.title'),
                render: (s) => (
                  <div className="s-dealcell">
                    {s.thumbnail_url && (
                      <span className="s-thumb">
                        <img src={mainAsset(s.thumbnail_url)} alt="" />
                      </span>
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div className="s-badges">
                        <span className="s-dealname">{s.title}</span>
                        {s.featured && <Badge tone="accent">{t('adminStore.common.featured')}</Badge>}
                        {mainSiteFields && placementOf(s) !== 'club' && <Badge tone="ok">{t(`adminStore.stories.placement.badge.${placementOf(s)}`)}</Badge>}
                        {isScheduled(s) && <Badge tone="warn">{t('adminStore.stories.scheduled')}</Badge>}
                      </div>
                      <div className="s-dim">
                        {s.media_type} &middot; {s.category}
                      </div>
                    </div>
                  </div>
                ),
              },
              { key: 'published', header: t('adminStore.mediaForm.publishedAt'), nowrap: true, render: (s) => date(s.published_at) },
              {
                key: 'actions',
                header: <span className="visually-hidden">{t('adminStore.common.edit')}</span>,
                align: 'right',
                render: (s) => (
                  <div className="s-actions">
                    <button type="button" className="btn btn--sm" onClick={() => setEditing(s)}>
                      {t('adminStore.common.edit')}
                    </button>
                    <button type="button" className="btn btn--sm" onClick={() => setRemoving(s)}>
                      {t('adminStore.common.remove')}
                    </button>
                  </div>
                ),
              },
            ]}
          />
        </>
      )}

      {editing && (
        <StoryEditor
          key={editing === 'new' ? 'new' : editing.id}
          story={editing === 'new' ? null : editing}
          mainSiteFields={mainSiteFields}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            toast(t('admin.app.saved'))
            load(true)
          }}
        />
      )}

      {removing && (
        <ConfirmDialog
          danger
          title={t('adminStore.mediaForm.confirmRemove')}
          body={<strong>{removing.title}</strong>}
          confirmLabel={t('adminStore.common.remove')}
          onConfirm={remove}
          onCancel={() => setRemoving(null)}
        />
      )}
    </>
  )
}

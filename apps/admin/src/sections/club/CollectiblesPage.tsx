import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge, type Tone } from '../../ui/Badge'
import { EmptyState } from '../../ui/EmptyState'
import { LoadError } from '../../ui/LoadError'
import { PageHeader } from '../../ui/PageHeader'
import { fetchSeries, type CollectibleSeries } from './storeApi'
import './store.css'

const RARITY_TONE: Record<string, Tone> = { epic: 'accent', rare: 'warn' }

/** Read-only: the state of every collectible series and card. */
export default function CollectiblesPage() {
  const { t } = useTranslation()
  const [series, setSeries] = useState<CollectibleSeries[]>([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const seq = useRef(0)

  const load = useCallback(async () => {
    const mine = ++seq.current
    setLoading(true)
    setLoadFailed(false)
    try {
      const rows = await fetchSeries()
      if (mine === seq.current) setSeries(rows)
    } catch {
      if (mine === seq.current) setLoadFailed(true)
    } finally {
      if (mine === seq.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const ready = !loading && !loadFailed

  return (
    <>
      <PageHeader eyebrow={t('admin.nav.club')} title={t('admin.nav.collectibles')} subtitle={t('adminStore.collectibles.infoText')} />

      {loading && (
        <p className="s-dim" role="status">
          {t('adminStore.common.loading')}
        </p>
      )}
      {!loading && loadFailed && <LoadError onRetry={load} message={t('adminStore.collectibles.loadFailed')} />}
      {ready && series.length === 0 && <EmptyState title={t('adminStore.collectibles.noSeries')} />}

      {ready &&
        series.map((s) => (
          <section key={s.id} className="s-series">
            <h2>{s.name}</h2>
            <p className="s-dim">
              {t('adminStore.collectibles.season', { season: s.season })} · {t('adminStore.collectibles.cardsCount', { count: s.totalCards })} ·{' '}
              {t('adminStore.collectibles.claimedByYou', { count: s.claimedCount })}
            </p>
            <div className="s-cards">
              {s.cards.map((card) => (
                <div key={card.id} className={`s-card${card.locked ? ' s-card--locked' : ''}`}>
                  <div className="s-cardhead">
                    <span>
                      {card.cardNumber}. {card.name}
                    </span>
                    <Badge tone={RARITY_TONE[card.rarity] ?? 'muted'}>{card.rarity}</Badge>
                  </div>
                  <div className="s-dim">
                    {t('adminStore.collectibles.pts', { count: card.pointsReward })}
                    {card.locked && card.lockReason ? ` · ${card.lockReason}` : ''}
                    {card.claimed && ` · ${t('adminStore.collectibles.claimed')}`}
                    {card.editionClosed && ` · ${t('adminStore.collectibles.closed')}`}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
    </>
  )
}

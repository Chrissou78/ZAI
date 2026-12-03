import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Dialog } from '../../ui/Dialog'
import { Table } from '../../ui/Table'
import PromoStatusBadge from './PromoStatusBadge'
import { fetchClaims, type AdminPromo, type PromoClaim } from './promoApi'
import { formatPoints, formatPromoDay, localeFor } from './promoUtil'
import './promos.css'

/** Who claimed one promo, with the headline numbers. */
export default function PromoClaims({
  promo,
  memberCount,
  onClose,
  onEdit,
}: {
  promo: AdminPromo
  memberCount: number
  onClose: () => void
  onEdit: () => void
}) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const [claims, setClaims] = useState<PromoClaim[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [query, setQuery] = useState('')

  useEffect(() => {
    let cancelled = false
    setClaims(null)
    setFailed(false)
    fetchClaims(promo.id)
      .then((rows) => {
        if (!cancelled) setClaims(rows)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [promo.id])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (claims || []).filter((c) => !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q))
  }, [claims, query])

  const rate = memberCount ? Math.round((promo.claimCount / memberCount) * 1000) / 10 : 0
  const eyebrow =
    promo.status === 'ended' ? t('adminStore.promos.endedOn', { date: formatPromoDay(promo.endsOn, lang) }) : t(`adminStore.promos.status.${promo.status}`)
  const stat = (value: string, label: string) => (
    <div className="p-stat">
      <div className="p-stat__v">{value}</div>
      <div className="p-stat__l">{label}</div>
    </div>
  )

  return (
    <Dialog
      wide
      title={
        <>
          <span className="p-eyebrow">{eyebrow}</span>
          {promo.title} <PromoStatusBadge status={promo.status} />
        </>
      }
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onEdit}>
            {t('adminStore.promos.claims.edit')}
          </button>
          <button type="button" className="btn btn--primary" onClick={onClose}>
            {t('adminStore.promos.claims.done')}
          </button>
        </>
      }
    >
      <div className="p-top">
        {promo.bannerUrl && <img src={promo.bannerUrl} alt="" />}
        <p>
          {/* Shown as typed, line breaks included. */}
          <span className="p-msg">{promo.message || t('adminStore.promos.claims.noText')}</span>
          <br />
          <strong>{t('adminStore.promos.window', { start: formatPromoDay(promo.startsOn, lang), end: formatPromoDay(promo.endsOn, lang) })}</strong>
          {' · '}
          {t('adminStore.promos.claims.pointsPerMember', { points: formatPoints(promo.points, lang) })}
        </p>
      </div>

      <div className="p-stats">
        {stat(formatPoints(promo.claimCount, lang), t('adminStore.promos.claims.statClaimed'))}
        {stat(formatPoints(promo.pointsGiven, lang), t('adminStore.promos.claims.statPointsGiven'))}
        {stat(`${rate.toLocaleString(localeFor(lang))}%`, t('adminStore.promos.claims.statOfMembers'))}
        {stat(promo.status === 'scheduled' ? '–' : formatPoints(promo.points, lang), t('adminStore.promos.claims.statEach'))}
      </div>

      <div className="p-head">
        <h3>{t('adminStore.promos.claims.who')}</h3>
        <input type="search" className="p-search" value={query} placeholder={t('adminStore.promos.claims.search')} aria-label={t('adminStore.promos.claims.search')} onChange={(e) => setQuery(e.target.value)} />
      </div>

      {failed && <p className="s-error" role="alert">{t('adminStore.promos.claims.loadFailed')}</p>}
      {!failed && claims === null && <p className="s-dim" role="status">{t('adminStore.common.loading')}</p>}
      {!failed && claims !== null && (
        <Table
          maxHeight="320px"
          rows={rows}
          rowKey={(c) => `${c.email}|${c.claimedAt}`}
          empty={claims.length === 0 ? t('adminStore.promos.claims.none') : t('adminStore.promos.claims.noMatch')}
          columns={[
            { key: 'member', header: t('adminStore.promos.claims.member'), render: (c) => c.name },
            { key: 'email', header: t('adminStore.promos.claims.email'), render: (c) => c.email },
            {
              key: 'date',
              header: t('adminStore.promos.claims.date'),
              nowrap: true,
              render: (c) => new Date(c.claimedAt).toLocaleDateString(localeFor(lang), { day: 'numeric', month: 'short', year: 'numeric' }),
            },
            { key: 'points', header: t('adminStore.promos.claims.points'), align: 'right', nowrap: true, render: (c) => `+${formatPoints(c.points, lang)}` },
          ]}
        />
      )}
    </Dialog>
  )
}

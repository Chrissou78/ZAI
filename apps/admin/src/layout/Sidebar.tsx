import type { ComponentType } from 'react'
import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Badges } from './useBadges'
import {
  BoxIcon,
  CalendarIcon,
  CardsIcon,
  InboxIcon,
  MailIcon,
  OverviewIcon,
  PercentIcon,
  PulseIcon,
  ReceiptIcon,
  ShieldIcon,
  StarIcon,
  StoryIcon,
  TagIcon,
} from '../ui/icons'

type Item = { to: string; label: string; icon: ComponentType<{ size?: number }>; badge?: keyof Badges }
type Group = { label?: string; items: Item[] }

export const NAV: Group[] = [
  { items: [{ to: '/', label: 'admin.nav.overview', icon: OverviewIcon }] },
  {
    label: 'admin.nav.mainSite',
    items: [
      { to: '/main/products', label: 'admin.nav.products', icon: BoxIcon },
      { to: '/main/orders', label: 'admin.nav.orders', icon: ReceiptIcon, badge: 'mainOrders' },
      { to: '/main/ski-requests', label: 'admin.nav.skiRequests', icon: MailIcon, badge: 'skiRequests' },
    ],
  },
  {
    label: 'admin.nav.club',
    items: [
      { to: '/club/claims', label: 'admin.nav.claims', icon: InboxIcon, badge: 'claims' },
      { to: '/club/deals', label: 'admin.nav.deals', icon: TagIcon },
      { to: '/club/collectibles', label: 'admin.nav.collectibles', icon: CardsIcon },
      { to: '/club/orders', label: 'admin.nav.orders', icon: ReceiptIcon, badge: 'clubOrders' },
      { to: '/club/points', label: 'admin.nav.points', icon: StarIcon },
      { to: '/club/promos', label: 'admin.nav.promos', icon: PercentIcon },
    ],
  },
  {
    label: 'admin.nav.content',
    items: [
      { to: '/content/stories', label: 'admin.nav.stories', icon: StoryIcon },
      { to: '/content/events', label: 'admin.nav.events', icon: CalendarIcon },
    ],
  },
  {
    label: 'admin.nav.system',
    items: [
      { to: '/system/checks', label: 'admin.nav.checks', icon: PulseIcon },
      { to: '/system/admins', label: 'admin.nav.admins', icon: ShieldIcon },
    ],
  },
]

export function Sidebar({ id, badges, onNavigate }: { id: string; badges: Badges; onNavigate?: () => void }) {
  const { t } = useTranslation()
  return (
    <nav id={id} className="sidebar" aria-label={t('admin.nav.label')}>
      {NAV.map((group, gi) => {
        const headingId = group.label ? `nav-group-${gi}` : undefined
        return (
          <div key={gi} className="nav-group" role={headingId ? 'group' : undefined} aria-labelledby={headingId}>
            {group.label && (
              <h2 id={headingId} className="nav-group__label">
                {t(group.label)}
              </h2>
            )}
            <ul className="nav-list">
              {group.items.map((item) => {
                const n = item.badge ? badges[item.badge] : 0
                const Icon = item.icon
                return (
                  <li key={item.to}>
                    <NavLink to={item.to} end={item.to === '/'} className="nav-link" onClick={onNavigate}>
                      <Icon size={16} />
                      <span className="nav-link__label">{t(item.label)}</span>
                      {n > 0 && (
                        <span className="nav-link__badge">
                          <span aria-hidden="true">{n > 99 ? '99+' : n}</span>
                          <span className="visually-hidden">{`(${t('admin.app.pendingCount', { count: n })})`}</span>
                        </span>
                      )}
                    </NavLink>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </nav>
  )
}

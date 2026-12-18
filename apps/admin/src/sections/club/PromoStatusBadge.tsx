import { useTranslation } from 'react-i18next'
import { Badge, type Tone } from '../../ui/Badge'
import type { PromoStatus } from './promoUtil'

const TONE: Record<PromoStatus, Tone> = { live: 'ok', scheduled: 'warn', ended: 'muted' }

export default function PromoStatusBadge({ status }: { status: PromoStatus }) {
  const { t } = useTranslation()
  return <Badge tone={TONE[status]}>{t(`adminStore.promos.status.${status}`)}</Badge>
}

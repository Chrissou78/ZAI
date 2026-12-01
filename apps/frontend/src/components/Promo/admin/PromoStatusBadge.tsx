import { useTranslation } from 'react-i18next';
import type { PromoStatus } from '../promo';

export default function PromoStatusBadge({ status }: { status: PromoStatus }) {
  const { t } = useTranslation();
  return <span className={`pm-badge ${status}`}>{t(`adminStore.promos.status.${status}`)}</span>;
}

import { useTranslation } from 'react-i18next'
import { PageHeader } from '../ui/PageHeader'
import { EmptyState } from '../ui/EmptyState'
import { ClockIcon } from '../ui/icons'

/** Placeholder for a section that has not been moved over yet. */
export function ComingSoon({ titleKey, groupKey }: { titleKey: string; groupKey?: string }) {
  const { t } = useTranslation()
  return (
    <>
      <PageHeader title={t(titleKey)} eyebrow={groupKey ? t(groupKey) : undefined} />
      <EmptyState title={t('admin.app.comingNext')} icon={<ClockIcon size={28} />}>
        {t('admin.app.comingNextHint')}
      </EmptyState>
    </>
  )
}

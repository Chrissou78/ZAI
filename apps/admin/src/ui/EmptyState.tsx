import type { ReactNode } from 'react'
import { InboxIcon } from './icons'

/** Nothing to show yet: a short title, optional explanation and action. */
export function EmptyState({
  title,
  action,
  children,
  icon,
}: {
  title: ReactNode
  action?: ReactNode
  children?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div className="empty">
      <span className="empty__icon">{icon ?? <InboxIcon size={28} />}</span>
      <p className="empty__title">{title}</p>
      {children && <p className="empty__body">{children}</p>}
      {action}
    </div>
  )
}

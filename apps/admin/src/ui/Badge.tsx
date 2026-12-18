import type { ReactNode } from 'react'

export type Tone = 'ok' | 'warn' | 'danger' | 'muted' | 'accent'

/** Status pill: paid / shipped / low stock / draft … */
export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`badge badge--${tone}`}>{children}</span>
}

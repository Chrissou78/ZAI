import type { ZaiEvent } from '@/lib/content'

/** The event the Home card and the About "Next event" block show: the first upcoming one. */
export function nextEvent(upcoming: ZaiEvent[]): ZaiEvent | null {
  return upcoming[0] ?? null
}

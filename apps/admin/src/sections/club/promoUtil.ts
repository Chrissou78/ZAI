/*
 * The club's promo helpers, copied for the admin (apps/admin never imports from apps/frontend).
 * Days are YYYY-MM-DD calendar days in Zurich.
 */

/** A promo as members receive it. */
export interface Promo {
  id: string
  title: string
  message: string
  startsOn: string
  endsOn: string
  points: number
  bannerUrl: string
}

export type PromoStatus = 'scheduled' | 'live' | 'ended'

const LOCALES: Record<string, string> = { en: 'en-GB', de: 'de-CH', fr: 'fr-CH', cs: 'cs-CZ', zh: 'zh-CN' }

export const localeFor = (lang: string | undefined): string => LOCALES[(lang || 'en').slice(0, 2)] || 'en-GB'

/** "1 Dec 2026" in the admin's language. The day is a calendar day, so format it in UTC. */
export function formatPromoDay(day: string, lang: string | undefined): string {
  const [y, m, d] = day.split('-').map(Number)
  if (!y || !m || !d) return day
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(localeFor(lang), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export const formatPoints = (n: number, lang: string | undefined): string => n.toLocaleString(localeFor(lang))

/** Today's calendar day in Zurich. Mirrors api/_lib/promos.js. */
export function zurichToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Zurich',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

/** Mirrors api/_lib/promos.js promoStatus: both days inclusive. */
export function promoStatus(p: { startsOn: string; endsOn: string }, today: string): PromoStatus {
  if (today < p.startsOn) return 'scheduled'
  if (today > p.endsOn) return 'ended'
  return 'live'
}

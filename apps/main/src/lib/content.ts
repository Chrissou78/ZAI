/*
 * Shapes of the club content the main site shows (events, journal stories).
 * Client-safe types only; the data comes from the shop API (src/lib/catalog.ts).
 */

/** An upcoming event as the events cards and the modal show it. */
export interface ZaiEvent {
  id: string
  d: string
  m: string
  cat: string
  full: string
  /** "21.10.2026" */
  short: string
  title: string
  place: string
  body: string
  meta?: string
  img: string
  /** CHF a member pays to register; 0 = free. */
  price: number
  /** The full price when a member price applies (shown struck through), else null. */
  was: number | null
}

export interface PastEvent {
  id: string
  title: string
  date: string
  place: string
}

export interface Story {
  slug: string
  title: string
  /** "Insights" */
  cat: string
  /** "Nov 20, 2025" */
  date: string
  excerpt: string
  /** Empty when the story has no image (the archive shows a placeholder). */
  img: string
  body: string[]
  featured: boolean
}

/** "1 min read" from the article body, at 200 words a minute. */
export function readingTime(s: Story): string {
  const words = s.body.join(' ').split(/\s+/).filter(Boolean).length
  return `${Math.max(1, Math.ceil(words / 200))} min read`
}

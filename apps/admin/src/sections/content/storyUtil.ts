import type { Story } from './storiesApi'

/** The product slug rule the server enforces: lowercase letters, digits, single dashes, at most 80. */
export const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/

export function slugValid(slug: string): boolean {
  const s = slug.trim()
  return s.length <= 80 && SLUG_RE.test(s)
}

/** Paragraphs are typed separated by blank lines; the server stores a list. */
export function parseBody(text: string): string[] {
  return text
    .split(/\n{2,}/)
    .map((x) => x.trim())
    .filter(Boolean)
}

export function bodyToText(body: unknown): string {
  return Array.isArray(body) ? body.join('\n\n') : ''
}

/** Published in the future: members do not see it yet. */
export function isScheduled(s: { published_at: string }, now: number = Date.now()): boolean {
  const t = new Date(s.published_at).getTime()
  return Number.isFinite(t) && t > now
}

/** Where a story appears: the Experience Club only, the main site only, or both. */
export type Placement = 'club' | 'main' | 'both'

export function placementOf(s: { show_on_main?: boolean; show_in_club?: boolean }): Placement {
  if (s.show_on_main !== true) return 'club'
  return s.show_in_club === false ? 'main' : 'both'
}

export function placementFlags(p: Placement): { showInClub: boolean; showOnMain: boolean } {
  return { showInClub: p !== 'main', showOnMain: p !== 'club' }
}

export type StoryFilter = 'all' | 'main' | 'club'

/** "main" and "club" list the stories that appear there, so a story on both is in each. */
export function filterStories(stories: Story[], filter: StoryFilter): Story[] {
  if (filter === 'main') return stories.filter((s) => placementOf(s) !== 'club')
  if (filter === 'club') return stories.filter((s) => placementOf(s) !== 'main')
  return stories
}

/** An ISO instant as the local value a datetime-local input wants. */
export function toLocalInput(iso: unknown): string {
  if (!iso) return ''
  const d = new Date(String(iso))
  if (Number.isNaN(d.getTime())) return ''
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

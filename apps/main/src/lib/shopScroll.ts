/** Pure helpers for the collection page's deep links, quick bar and section headers. */

/** Space to leave above a section: fixed nav + sticky quick bar + a small gap. */
export function stickyOffset(navH: number | null, barH: number | null): number {
  return (navH ?? 0) + (barH ?? 0) + 8
}

/**
 * Scroll-spy: the last section (in `ids` order) whose document-top is at or above `line`.
 * `tops` holds document-relative tops; ids missing from the page are skipped.
 */
export function activeSection(ids: string[], tops: Record<string, number>, line: number, fallback: string): string {
  let cur = fallback
  for (const id of ids) {
    const top = tops[id]
    if (top !== undefined && top <= line) cur = id
  }
  return cur
}

/**
 * If `href` points at one of `ids` on the page we are already on, return that id, else null.
 * Used to catch same-page hash links, which do not fire `hashchange` when routed by next/link.
 */
export function sameSectionHash(href: string, cur: { origin: string; pathname: string }, ids: string[]): string | null {
  let url: URL
  try { url = new URL(href, cur.origin + cur.pathname) } catch { return null }
  if (url.origin !== cur.origin) return null
  const strip = (p: string) => (p.length > 1 ? p.replace(/\/+$/, '') : p)
  if (strip(url.pathname) !== strip(cur.pathname)) return null
  let id: string
  try { id = decodeURIComponent(url.hash.slice(1)) } catch { return null }
  return ids.includes(id) ? id : null
}

/** "03 models" */
export function modelsLabel(count: number): string {
  return `${String(count).padStart(2, '0')} models`
}

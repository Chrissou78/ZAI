/** The event id in a `#event-<id>` hash (the Home and About next-event links), or null. */
export function eventIdFromHash(hash: string): string | null {
  if (!hash.startsWith('#event-')) return null
  const raw = hash.slice('#event-'.length)
  if (!raw) return null
  try {
    return decodeURIComponent(raw)
  } catch {
    return null
  }
}

/** The listed event a hash points at; null for other hashes, unknown ids and past events (not in the list). */
export function findUpcoming<T extends { id: string }>(upcoming: T[], hash: string): T | null {
  const id = eventIdFromHash(hash)
  return id === null ? null : (upcoming.find((e) => e.id === id) ?? null)
}

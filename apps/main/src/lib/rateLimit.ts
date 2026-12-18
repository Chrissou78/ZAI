/*
 * A small in-memory limit per key (one process; resets on restart). Bounded:
 * expired keys are dropped, and past `maxKeys` the oldest window goes first.
 */

export interface RateLimiter {
  /** Counts one attempt for `key`; false when the key is over its limit in the current window. */
  hit(key: string, now?: number): boolean
  /** Number of keys currently tracked. */
  size(): number
}

export function createRateLimiter({ max, windowMs, maxKeys = 10_000 }: { max: number; windowMs: number; maxKeys?: number }): RateLimiter {
  // Insertion order = window start order, so the first entries are the oldest.
  const hits = new Map<string, { start: number; count: number }>()

  function prune(now: number) {
    for (const [k, v] of hits) {
      if (now - v.start < windowMs) break
      hits.delete(k)
    }
  }

  return {
    hit(key, now = Date.now()) {
      prune(now)
      const e = hits.get(key)
      if (e) {
        e.count++
        return e.count <= max
      }
      while (hits.size >= maxKeys) hits.delete(hits.keys().next().value as string)
      hits.set(key, { start: now, count: 1 })
      return true
    },
    size: () => hits.size,
  }
}

/** The caller's address behind the proxy: first x-forwarded-for value, else x-real-ip, else 'unknown'. */
export function clientIp(headers: Headers): string {
  const fwd = headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  return fwd || headers.get('x-real-ip')?.trim() || 'unknown'
}

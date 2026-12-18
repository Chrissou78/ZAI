/*
 * A small download queue: at most `max` jobs run together; high-priority requests jump
 * ahead of the waiting ones; and a waiting job whose consumers have all let go is dropped
 * before it starts. Requests for the same key share one job.
 */
export interface JobHandle<T> {
  promise: Promise<T>
  /** The consumer no longer needs the result. Safe to call more than once. */
  release: () => void
}

interface Entry<T> {
  key: string
  run: () => Promise<T>
  consumers: number
  started: boolean
  promise: Promise<T>
  resolve: (v: T) => void
  reject: (e: unknown) => void
}

export const CANCELLED = 'cancelled'

export function createJobQueue(max: number) {
  const entries = new Map<string, Entry<any>>()
  let waiting: Entry<any>[] = []
  let active = 0

  const pump = () => {
    while (active < max && waiting.length > 0) {
      const e = waiting.shift()!
      e.started = true
      active++
      e.run()
        .then(e.resolve, e.reject)
        .finally(() => {
          active--
          entries.delete(e.key)
          pump()
        })
    }
  }

  function request<T>(key: string, run: () => Promise<T>, high = false): JobHandle<T> {
    let e = entries.get(key) as Entry<T> | undefined
    if (!e) {
      const made = { key, run, consumers: 0, started: false } as Entry<T>
      made.promise = new Promise<T>((resolve, reject) => {
        made.resolve = resolve
        made.reject = reject
      })
      made.promise.catch(() => {}) // a dropped job must not surface as an unhandled rejection
      entries.set(key, made)
      waiting.push(made)
      e = made
    }
    e.consumers++
    if (high && !e.started) {
      waiting = [e, ...waiting.filter((w) => w !== e)]
    }
    pump()

    let released = false
    const entry = e
    return {
      promise: entry.promise,
      release: () => {
        if (released) return
        released = true
        entry.consumers--
        if (entry.consumers <= 0 && !entry.started) {
          waiting = waiting.filter((w) => w !== entry)
          entries.delete(entry.key)
          entry.reject(new Error(CANCELLED))
        }
      },
    }
  }

  return { request, size: () => waiting.length }
}

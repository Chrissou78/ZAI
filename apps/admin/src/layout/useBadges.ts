import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { clubOrdersToShip } from './badgeMath'

export type Badges = { claims: number; clubOrders: number; mainOrders: number; skiRequests: number }

const EVERY_MS = 60_000

const count = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null)

/**
 * Sidebar counts, polled every 60 s (and when the tab comes back into view).
 * A failed call keeps the last value. The club order count already includes
 * main-site orders; the main-site shop answers 503 when it is not set up.
 */
export function useBadges(): Badges {
  const [badges, setBadges] = useState<Badges>({ claims: 0, clubOrders: 0, mainOrders: 0, skiRequests: 0 })

  useEffect(() => {
    let alive = true
    let running = false

    const poll = async () => {
      if (running || document.visibilityState === 'hidden') return
      running = true
      const [claims, clubOrders, mainOrders, ski] = await Promise.allSettled([
        api.get('/products/admin/pending-count'),
        api.get('/store/admin/orders/pending-count'),
        api.get('/shop/admin/orders', { params: { filter: 'to_ship' } }),
        api.get('/shop/admin/ski-requests'),
      ])
      running = false
      if (!alive) return
      setBadges((prev) => {
        const next = { ...prev }
        if (claims.status === 'fulfilled') next.claims = count(claims.value.data?.count) ?? prev.claims
        if (mainOrders.status === 'fulfilled') {
          const list = mainOrders.value.data?.data
          if (Array.isArray(list)) next.mainOrders = list.length
        } else if ((mainOrders.reason as any)?.response?.status === 503) {
          next.mainOrders = 0
        }
        if (ski.status === 'fulfilled') {
          const list = ski.value.data?.data
          if (Array.isArray(list)) next.skiRequests = list.filter((r: { handledAt?: unknown }) => !r?.handledAt).length
        } else if ((ski.reason as any)?.response?.status === 503) {
          next.skiRequests = 0
        }
        // The club count includes main-site orders: take them out (last known main count if that call failed).
        const pending = clubOrders.status === 'fulfilled' ? count(clubOrders.value.data?.count) : null
        if (pending !== null) next.clubOrders = clubOrdersToShip(pending, next.mainOrders)
        return next.claims === prev.claims && next.clubOrders === prev.clubOrders && next.mainOrders === prev.mainOrders && next.skiRequests === prev.skiRequests
          ? prev
          : next
      })
    }

    void poll()
    const timer = setInterval(() => void poll(), EVERY_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void poll()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      alive = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  return badges
}

import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))

import { api } from '../src/lib/api'
import { adjustStock, describeError, fetchOrders, isShopUnavailable, reorderProducts } from '../src/sections/main/shopApi'

const ok = (data: unknown) => ({ data: { success: true, data } })
const mocked = api as unknown as Record<'get' | 'post' | 'put' | 'delete', ReturnType<typeof vi.fn>>

beforeEach(() => {
  for (const fn of Object.values(mocked)) fn.mockReset()
})

describe('shopApi requests', () => {
  it('fetchOrders sends the filter as a query', async () => {
    mocked.get.mockResolvedValue(ok([]))
    await fetchOrders('to_ship')
    expect(mocked.get).toHaveBeenCalledWith('/shop/admin/orders?filter=to_ship')
  })

  it('fetchOrders("all") sends no query', async () => {
    mocked.get.mockResolvedValue(ok([]))
    await fetchOrders('all')
    expect(mocked.get).toHaveBeenCalledWith('/shop/admin/orders')
  })

  it('adjustStock posts delta and reason and returns the new stock', async () => {
    mocked.post.mockResolvedValue(ok({ stock: 7 }))
    await expect(adjustStock('v1', -2, 'damaged')).resolves.toBe(7)
    expect(mocked.post).toHaveBeenCalledWith('/shop/admin/variants/v1/stock', { delta: -2, reason: 'damaged' })
  })

  it('reorderProducts puts the group and ids', async () => {
    mocked.put.mockResolvedValue(ok(null))
    await reorderProducts('ski', ['a', 'b'])
    expect(mocked.put).toHaveBeenCalledWith('/shop/admin/products/order', { grp: 'ski', ids: ['a', 'b'] })
  })

  it('throws the server message when success is false', async () => {
    mocked.get.mockResolvedValue({ data: { success: false, error: 'boom' } })
    await expect(fetchOrders('all')).rejects.toThrow('boom')
  })
})

describe('describeError', () => {
  const t = (key: string) => key
  const fail = (error: string) => ({ response: { data: { error } } })

  it('maps the known codes to translated messages', () => {
    expect(describeError(fail('conflict'), t)).toBe('adminStore.shop.errors.conflict')
    expect(describeError(fail('below_zero'), t)).toBe('adminStore.shop.errors.belowZero')
    expect(describeError(fail('not_paid'), t)).toBe('adminStore.shop.orders.notPaid')
    expect(describeError(fail('forbidden'), t)).toBe('adminStore.shop.errors.forbidden')
  })

  it('never shows raw server text: other codes fall back, common failures are translated', () => {
    expect(describeError(fail('something odd'), t)).toBe('adminStore.common.saveFailed')
    expect(describeError(new Error('x'), t)).toBe('adminStore.common.saveFailed')
    expect(describeError(fail('something odd'), t, 'admin.errors.removeFailed')).toBe('admin.errors.removeFailed')
    expect(describeError({ isAxiosError: true, code: 'ERR_NETWORK', message: 'Network Error' }, t)).toBe('admin.errors.unreachable')
    expect(describeError(new Error('conflict'), t)).toBe('adminStore.shop.errors.conflict')
  })
})

describe('isShopUnavailable', () => {
  it('is true only for 503 shop_unavailable', () => {
    expect(isShopUnavailable({ response: { status: 503, data: { error: 'shop_unavailable' } } })).toBe(true)
    expect(isShopUnavailable({ response: { status: 503, data: { error: 'other' } } })).toBe(false)
    expect(isShopUnavailable({ response: { status: 500, data: { error: 'shop_unavailable' } } })).toBe(false)
    expect(isShopUnavailable(new Error('x'))).toBe(false)
  })
})

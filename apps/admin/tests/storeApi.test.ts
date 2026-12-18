import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))

import { api } from '../src/lib/api'
import { buildDealPayload, dealToDraft, emptyDeal, imageProblem, toNumericString } from '../src/sections/club/dealUtil'
import {
  archiveDeal,
  attemptFor,
  fetchClubOrders,
  fetchDeals,
  fetchPointsHistory,
  grantKey,
  grantPoints,
  saveDeal,
  setClubOrderShipped,
  shipTo,
  uploadDealImage,
  type ClubOrder,
} from '../src/sections/club/storeApi'

const ok = (data?: unknown) => ({ data: { success: true, data } })
const mocked = api as unknown as Record<'get' | 'post' | 'put' | 'delete', ReturnType<typeof vi.fn>>

beforeEach(() => {
  for (const fn of Object.values(mocked)) fn.mockReset()
})

describe('deals requests', () => {
  it('creates with POST and updates with PUT on the id', async () => {
    mocked.post.mockResolvedValue(ok())
    mocked.put.mockResolvedValue(ok())
    await saveDeal(null, { title: 'a' })
    expect(mocked.post).toHaveBeenCalledWith('/store/deals/admin', { title: 'a' })
    await saveDeal('d 1', { title: 'b' })
    expect(mocked.put).toHaveBeenCalledWith('/store/deals/admin/d%201', { title: 'b' })
  })

  it('archives with DELETE', async () => {
    mocked.delete.mockResolvedValue(ok())
    await archiveDeal('d1')
    expect(mocked.delete).toHaveBeenCalledWith('/store/deals/admin/d1')
  })

  it('hides deactivated deals from the list', async () => {
    mocked.get.mockResolvedValue(ok([{ id: 'a', active: true }, { id: 'b', active: false }, { id: 'c' }]))
    expect((await fetchDeals()).map((d) => d.id)).toEqual(['a', 'c'])
  })

  it('uploads the image as a data URI and returns the hosted url', async () => {
    mocked.post.mockResolvedValue(ok({ url: 'https://img/x.png' }))
    await expect(uploadDealImage('data:image/png;base64,AA')).resolves.toBe('https://img/x.png')
    expect(mocked.post).toHaveBeenCalledWith('/store/deals/admin/upload-image', { image: 'data:image/png;base64,AA' })
  })

  it('throws the server message when success is false', async () => {
    mocked.post.mockResolvedValue({ data: { success: false, error: 'nope' } })
    await expect(saveDeal(null, {})).rejects.toThrow('nope')
  })
})

describe('deal validation', () => {
  it('cleans displayed prices', () => {
    expect(toNumericString("CHF 1’950,50")).toBe('1950.50')
    expect(toNumericString("1'950")).toBe('1950')
    expect(toNumericString(null)).toBe('')
  })

  it('sends a points-only deal with zeroed money fields', () => {
    const r = buildDealPayload({ ...emptyDeal(), title: 't', points_only: true, points_price: '500', price_chf: '99', max_points_discount: 40 })
    expect(r).toMatchObject({ ok: true, payload: { points_only: true, points_price: 500, price_chf: 0, max_points_discount: 0 } })
  })

  it('requires a points price for points-only and a price otherwise', () => {
    expect(buildDealPayload({ ...emptyDeal(), points_only: true, points_price: '0' })).toEqual({ ok: false, error: 'pointsPriceRequired' })
    expect(buildDealPayload({ ...emptyDeal(), price_chf: '' })).toEqual({ ok: false, error: 'priceInvalid' })
    expect(buildDealPayload({ ...emptyDeal(), price_chf: '-1' })).toEqual({ ok: false, error: 'priceInvalid' })
  })

  it('clamps the discount percent and zeroes points price for money deals', () => {
    const r = buildDealPayload({ ...emptyDeal(), price_chf: '10', discount_percent: 250, points_price: '7' })
    expect(r).toMatchObject({ ok: true, payload: { price_chf: 10, discount_percent: 100, points_price: 0, points_only: false } })
  })

  it('turns an existing deal into form strings', () => {
    expect(dealToDraft({ price_chf: 12.5, points_price: null })).toMatchObject({ price_chf: '12.5', points_price: '', points_only: false })
  })

  it('accepts JPG, PNG and WebP up to 8 MB only', () => {
    expect(imageProblem({ type: 'image/gif', size: 1 })).toBe('imageUploadTypeError')
    expect(imageProblem({ type: 'image/webp', size: 8 * 1024 * 1024 + 1 })).toBe('imageUploadSizeError')
    expect(imageProblem({ type: 'image/jpeg', size: 8 * 1024 * 1024 })).toBeNull()
  })
})

describe('club orders', () => {
  it('lists and marks shipped with the boolean body', async () => {
    mocked.get.mockResolvedValue(ok([]))
    await fetchClubOrders()
    expect(mocked.get).toHaveBeenCalledWith('/store/admin/orders')
    mocked.post.mockResolvedValue(ok())
    await setClubOrderShipped('o1', true)
    expect(mocked.post).toHaveBeenCalledWith('/store/admin/orders/o1/ship', { shipped: true })
    await setClubOrderShipped('o1', false)
    expect(mocked.post).toHaveBeenLastCalledWith('/store/admin/orders/o1/ship', { shipped: false })
  })

  it('shipTo prefers the captured address and falls back to the profile', () => {
    const base = { member_name: 'Mia', profile_street: 'P St', profile_city: 'Bern', ship_street: null, ship_city: null } as unknown as ClubOrder
    expect(shipTo(base)).toMatchObject({ captured: false, name: 'Mia', street: 'P St', city: 'Bern' })
    const captured = { ...base, ship_street: 'S St', ship_city: 'Zug', ship_first_name: 'A', ship_family_name: 'B' } as ClubOrder
    expect(shipTo(captured)).toMatchObject({ captured: true, name: 'A B', street: 'S St', city: 'Zug' })
  })
})

describe('points', () => {
  it('posts exactly userIds, amount, note and batchId', async () => {
    mocked.post.mockResolvedValue(ok({ amount: 5, requested: 2, granted: 2, skippedAsDuplicate: 0 }))
    await grantPoints({ userIds: ['u1', 'u2'], amount: 5, note: 'thanks', batchId: 'b-1' })
    expect(mocked.post).toHaveBeenCalledWith('/store/admin/points/grant', { userIds: ['u1', 'u2'], amount: 5, note: 'thanks', batchId: 'b-1' })
  })

  it('reads the history from the admin endpoint', async () => {
    mocked.get.mockResolvedValue(ok([{ id: 'l1' }]))
    await expect(fetchPointsHistory()).resolves.toEqual([{ id: 'l1' }])
    expect(mocked.get).toHaveBeenCalledWith('/store/admin/points/history')
  })

  it('reuses the batch id for a retry of the same grant and changes it for a different one', () => {
    let n = 0
    const gen = () => `id-${++n}`
    const key = grantKey(['b', 'a'], 10, 'x')
    const first = attemptFor(null, key, gen)
    expect(attemptFor(first, grantKey(['a', 'b'], 10, 'x'), gen)).toBe(first)
    expect(n).toBe(1)
    const other = attemptFor(first, grantKey(['a', 'b'], 11, 'x'), gen)
    expect(other.batchId).toBe('id-2')
  })
})

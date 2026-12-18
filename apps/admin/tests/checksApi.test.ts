import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn() },
}))

import { api } from '../src/lib/api'
import { fetchDiagnostics, fetchRecentMints, reconcileMinting } from '../src/sections/system/checksApi'

const mocked = api as unknown as Record<'get' | 'post', ReturnType<typeof vi.fn>>

beforeEach(() => {
  mocked.get.mockReset()
  mocked.post.mockReset()
})

describe('checksApi', () => {
  it('reads the diagnostics report', async () => {
    const data = { env: { groups: [] }, mail: {} }
    mocked.get.mockResolvedValue({ data: { success: true, data } })
    expect(await fetchDiagnostics()).toBe(data)
    expect(mocked.get).toHaveBeenCalledWith('/store/admin/diagnostics')
  })

  it('rejects an unsuccessful diagnostics answer', async () => {
    mocked.get.mockResolvedValue({ data: { success: false } })
    await expect(fetchDiagnostics()).rejects.toThrow()
  })

  it('asks for the last 20 mint attempts', async () => {
    mocked.get.mockResolvedValue({ data: { success: true, data: [{ id: 'a' }] } })
    expect(await fetchRecentMints()).toEqual([{ id: 'a' }])
    expect(mocked.get).toHaveBeenCalledWith('/products/mint-debug/recent', { params: { limit: 20 } })
  })

  it('returns an empty list when there are no attempts', async () => {
    mocked.get.mockResolvedValue({ data: { success: true } })
    expect(await fetchRecentMints()).toEqual([])
  })

  it('posts the reconcile request and returns its results', async () => {
    mocked.post.mockResolvedValue({ data: { success: true, checked: 1, results: [{ id: 'x', action: 'finalized' }] } })
    expect(await reconcileMinting()).toEqual([{ id: 'x', action: 'finalized' }])
    expect(mocked.post).toHaveBeenCalledWith('/products/claim-requests/reconcile-minting')
  })
})
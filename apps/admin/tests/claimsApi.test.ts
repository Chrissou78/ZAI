import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
  apiError: (e: any) => e?.response?.data?.error ?? e?.message ?? null,
}))

import { api } from '../src/lib/api'
import {
  claimError,
  fetchCatalog,
  fetchClaim,
  fetchClaimable,
  fetchClaims,
  fetchExperienceCard,
  fetchProofBlob,
  rejectClaim,
  saveClaimableOrder,
  validateClaim,
} from '../src/sections/club/claimsApi'

const ok = (data: unknown, extra: object = {}) => ({ data: { success: true, data, ...extra } })
const mocked = api as unknown as Record<'get' | 'post' | 'put' | 'delete', ReturnType<typeof vi.fn>>

beforeEach(() => {
  for (const fn of Object.values(mocked)) fn.mockReset()
})

describe('claimsApi requests', () => {
  it('fetchClaims sends the status as a query', async () => {
    mocked.get.mockResolvedValue(ok([{ id: 'c1' }]))
    await expect(fetchClaims('pending')).resolves.toEqual([{ id: 'c1' }])
    expect(mocked.get).toHaveBeenCalledWith('/products/claim-requests?status=pending')
  })

  it('fetchClaims("all") sends no query', async () => {
    mocked.get.mockResolvedValue(ok([]))
    await fetchClaims('all')
    expect(mocked.get).toHaveBeenCalledWith('/products/claim-requests')
  })

  it('fetchClaims throws the server message when the call is not successful', async () => {
    mocked.get.mockResolvedValue({ data: { success: false, error: 'nope' } })
    await expect(fetchClaims('rejected')).rejects.toThrow('nope')
  })

  it('reads the catalog, the claimable products (including switched-off ones) and the experience card', async () => {
    mocked.get.mockResolvedValue(ok([]))
    await fetchCatalog()
    expect(mocked.get).toHaveBeenLastCalledWith('/products/catalog')
    await fetchClaimable()
    expect(mocked.get).toHaveBeenLastCalledWith('/products/claimable?all=1')
    mocked.get.mockResolvedValue(ok({ rwaId: 'r1', name: 'Card', image: '' }))
    await expect(fetchExperienceCard()).resolves.toEqual({ rwaId: 'r1', name: 'Card', image: '' })
    expect(mocked.get).toHaveBeenLastCalledWith('/products/experience-card')
  })

  it('validateClaim posts rwaId and note and reports a queued mint', async () => {
    mocked.post.mockResolvedValue({ data: { success: true, queued: true } })
    await expect(validateClaim('c 1', { rwaId: 'r9', adminNote: 'ok' })).resolves.toEqual({ queued: true })
    expect(mocked.post).toHaveBeenCalledWith('/products/claim-requests/c%201/validate', { rwaId: 'r9', adminNote: 'ok' })
  })

  it('validateClaim reports a mint that did not start', async () => {
    mocked.post.mockResolvedValue({ data: { success: true, queued: false, mintResult: { error: 'wallet missing' } } })
    await expect(validateClaim('c1', { rwaId: 'r9', adminNote: '' })).resolves.toEqual({ queued: false, mintError: 'wallet missing' })
  })

  it('validateClaim passes on the mint service status and an unanswered (uncertain) mint', async () => {
    mocked.post.mockResolvedValue({ data: { success: true, status: 'pending', queued: false, mintResult: { status: 400, error: 'sold out' } } })
    await expect(validateClaim('c1', { rwaId: 'r9', adminNote: '' })).resolves.toEqual({ queued: false, mintError: 'sold out', mintStatus: 400 })
    mocked.post.mockResolvedValue({ data: { success: true, status: 'minting', queued: false, mintResult: { status: 503, uncertain: true, error: 'x' } } })
    await expect(validateClaim('c1', { rwaId: 'r9', adminNote: '' })).resolves.toEqual({ queued: false, mintError: 'x', mintStatus: 503, uncertain: true })
  })

  it('fetchClaim finds one claim in the full list, or null', async () => {
    mocked.get.mockResolvedValue(ok([{ id: 'c1', status: 'pending' }, { id: 'c2', status: 'minting' }]))
    await expect(fetchClaim('c2')).resolves.toEqual({ id: 'c2', status: 'minting' })
    expect(mocked.get).toHaveBeenLastCalledWith('/products/claim-requests')
    await expect(fetchClaim('gone')).resolves.toBeNull()
  })

  it('validateClaim rejects when the server refuses', async () => {
    mocked.post.mockResolvedValue({ data: { success: false, error: 'Already validated' } })
    await expect(validateClaim('c1', { rwaId: 'r9', adminNote: '' })).rejects.toThrow('Already validated')
  })

  it('rejectClaim posts the note', async () => {
    mocked.post.mockResolvedValue({ data: { success: true, status: 'rejected' } })
    await rejectClaim('c1', { adminNote: 'blurry receipt' })
    expect(mocked.post).toHaveBeenCalledWith('/products/claim-requests/c1/reject', { adminNote: 'blurry receipt' })
  })

  it('saveClaimableOrder puts the order and the switched-off products', async () => {
    mocked.put.mockResolvedValue({ data: { success: true, count: 2 } })
    await saveClaimableOrder(['0xa', '0xb'], ['0xb'])
    expect(mocked.put).toHaveBeenCalledWith('/products/admin/claimable-order', { order: ['0xa', '0xb'], hidden: ['0xb'] })
  })

  it('fetchProofBlob asks for a blob through the shared client', async () => {
    const blob = new Blob(['x'], { type: 'image/jpeg' })
    mocked.get.mockResolvedValue({ data: blob })
    await expect(fetchProofBlob('c1')).resolves.toBe(blob)
    expect(mocked.get).toHaveBeenCalledWith('/products/claim-proof/c1', { responseType: 'blob' })
  })

  it('claimError translates the common failures and falls back to the given key, never raw server text', () => {
    const t = (key: string) => key
    expect(claimError({ response: { status: 403, data: { error: 'Forbidden' } } }, t, 'fallback')).toBe('admin.errors.forbidden')
    expect(claimError({ response: { status: 400, data: { error: 'Claim is not pending' } } }, t, 'fallback')).toBe('fallback')
    expect(claimError(undefined, t, 'fallback')).toBe('fallback')
  })
})

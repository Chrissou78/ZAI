import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}))

import { api } from '../src/lib/api'
import {
  addAdmin,
  adminsError,
  fetchAdmins,
  fetchCandidates,
  filterCandidates,
  removeAdmin,
  removePending,
  type Candidate,
} from '../src/sections/system/adminsApi'

const mocked = api as unknown as Record<'get' | 'post' | 'delete', ReturnType<typeof vi.fn>>
const t = (key: string) => key

beforeEach(() => {
  mocked.get.mockReset()
  mocked.post.mockReset()
  mocked.delete.mockReset()
})

describe('adminsApi', () => {
  it('reads the admins, the waiting e-mails and whether the caller may remove them', async () => {
    const data = { canRemove: true, admins: [{ userId: 'a' }], pending: [{ email: 'x@y.z' }] }
    mocked.get.mockResolvedValue({ data: { success: true, data } })
    expect(await fetchAdmins()).toEqual(data)
    expect(mocked.get).toHaveBeenCalledWith('/admins')
  })

  it('fills in empty lists when the answer leaves them out', async () => {
    mocked.get.mockResolvedValue({ data: { success: true, data: {} } })
    expect(await fetchAdmins()).toEqual({ canRemove: false, admins: [], pending: [] })
  })

  it('rejects an unsuccessful answer with its code', async () => {
    mocked.get.mockResolvedValue({ data: { success: false, error: 'members_unavailable' } })
    await expect(fetchCandidates()).rejects.toThrow('members_unavailable')
  })

  it('reads the members who can be made admin', async () => {
    mocked.get.mockResolvedValue({ data: { success: true, data: [{ userId: 'm', name: 'Mia', email: 'mia@x.y' }] } })
    expect(await fetchCandidates()).toEqual([{ userId: 'm', name: 'Mia', email: 'mia@x.y' }])
    expect(mocked.get).toHaveBeenCalledWith('/admins/candidates')
  })

  it('adds an admin by member id', async () => {
    mocked.post.mockResolvedValue({ data: { success: true, data: { userId: 'm', role: 'admin' } } })
    expect(await addAdmin('m')).toEqual({ userId: 'm', role: 'admin' })
    expect(mocked.post).toHaveBeenCalledWith('/admins', { userId: 'm' })
  })

  it('removes an admin and a waiting e-mail, escaping what goes into the address', async () => {
    mocked.delete.mockResolvedValue({ data: { success: true } })
    await removeAdmin('id/with space')
    expect(mocked.delete).toHaveBeenCalledWith('/admins/id%2Fwith%20space')
    await removePending('a+b@x.y')
    expect(mocked.delete).toHaveBeenCalledWith('/admins/pending/a%2Bb%40x.y')
  })
})

describe('filterCandidates', () => {
  const list: Candidate[] = [
    { userId: '1', name: 'Mia Member', email: 'mia@zai.example' },
    { userId: '2', name: 'Nils Newbie', email: 'nils@other.example' },
  ]
  it('returns everyone for an empty search', () => {
    expect(filterCandidates(list, '  ')).toEqual(list)
  })
  it('matches name or e-mail, ignoring case', () => {
    expect(filterCandidates(list, 'NILS').map((c) => c.userId)).toEqual(['2'])
    expect(filterCandidates(list, 'zai.example').map((c) => c.userId)).toEqual(['1'])
    expect(filterCandidates(list, 'nobody')).toEqual([])
  })
})

describe('adminsError', () => {
  const failed = (status: number, error: string) => ({ isAxiosError: true, response: { status, data: { success: false, error } } })
  it('explains the rules the server enforces', () => {
    expect(adminsError(failed(403, 'owner_only'), t)).toBe('admin.admins.errors.ownerOnly')
    expect(adminsError(failed(409, 'fixed_in_settings'), t)).toBe('admin.admins.errors.fixed')
    expect(adminsError(failed(409, 'cannot_remove_owner'), t)).toBe('admin.admins.errors.owner')
    expect(adminsError(failed(404, 'not_member'), t)).toBe('admin.admins.errors.notMember')
    expect(adminsError(failed(502, 'members_unavailable'), t)).toBe('admin.admins.errors.membersUnavailable')
    expect(adminsError(new Error('members_unavailable'), t)).toBe('admin.admins.errors.membersUnavailable')
  })
  it('falls back to the common messages, then to its own', () => {
    expect(adminsError(failed(429, 'x'), t)).toBe('admin.errors.tooMany')
    expect(adminsError(failed(400, 'invalid_user'), t)).toBe('admin.admins.errors.failed')
  })
})

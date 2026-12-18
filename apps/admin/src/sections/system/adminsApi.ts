import { api } from '../../lib/api'
import { apiError, errorText } from '../../lib/errors'

/* Who may use the admin. The club API (/api/admins) is the only thing that changes the roles. */

export interface AdminRow {
  userId: string
  role: 'owner' | 'admin'
  name: string
  email: string
  since: string | null
  /** The signed-in user's own row. */
  you: boolean
  /** Named in the server setting ZAI_ADMIN_EMAILS: cannot be removed from here. */
  fixed: boolean
}

/** An e-mail on the admin list whose owner has not signed in yet. */
export interface PendingRow {
  email: string
  since: string | null
  fixed: boolean
}

export interface AdminsData {
  /** True for the owner: every admin can add admins, only the owner removes them. */
  canRemove: boolean
  admins: AdminRow[]
  pending: PendingRow[]
}

export interface Candidate {
  userId: string
  name: string
  email: string
}

function unwrap<T>(res: { data?: any }): T {
  if (!res.data?.success) throw new Error(typeof res.data?.error === 'string' && res.data.error ? res.data.error : 'failed')
  return res.data.data as T
}

export async function fetchAdmins(): Promise<AdminsData> {
  const d = unwrap<Partial<AdminsData> | undefined>(await api.get('/admins')) || {}
  return {
    canRemove: d.canRemove === true,
    admins: Array.isArray(d.admins) ? d.admins : [],
    pending: Array.isArray(d.pending) ? d.pending : [],
  }
}

export async function fetchCandidates(): Promise<Candidate[]> {
  const list = unwrap<Candidate[] | undefined>(await api.get('/admins/candidates'))
  return Array.isArray(list) ? list : []
}

export async function addAdmin(userId: string): Promise<AdminRow> {
  return unwrap<AdminRow>(await api.post('/admins', { userId }))
}

export async function removeAdmin(userId: string): Promise<void> {
  unwrap(await api.delete(`/admins/${encodeURIComponent(userId)}`))
}

export async function removePending(email: string): Promise<void> {
  unwrap(await api.delete(`/admins/pending/${encodeURIComponent(email)}`))
}

export function filterCandidates(list: Candidate[], search: string): Candidate[] {
  const q = search.trim().toLowerCase()
  if (!q) return list
  return list.filter((c) => c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q))
}

const OWN_ERRORS: Record<string, string> = {
  owner_only: 'admin.admins.errors.ownerOnly',
  fixed_in_settings: 'admin.admins.errors.fixed',
  cannot_remove_owner: 'admin.admins.errors.owner',
  not_member: 'admin.admins.errors.notMember',
  members_unavailable: 'admin.admins.errors.membersUnavailable',
}

/** A message for a failed call: this section's own rules first, then the common failures. */
export function adminsError(err: unknown, t: (key: string) => string): string {
  const own = OWN_ERRORS[apiError(err) || '']
  return own ? t(own) : errorText(err, t, 'admin.admins.errors.failed')
}

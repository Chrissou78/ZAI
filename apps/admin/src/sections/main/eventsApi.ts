import { api } from '../../lib/api'
import { apiError, errorText } from '../../lib/errors'

/*
 * Events: one list for the Experience Club and the main site (club API /api/events/admin).
 * Since December 2026 club registrations live here too, not in Engage.
 */

export type EventTier = 'all' | 'white' | 'blue' | 'red' | 'black' | 'diamond'
export const EVENT_TIERS: EventTier[] = ['all', 'white', 'blue', 'red', 'black', 'diamond']

export interface AdminEvent {
  id: string
  title: string
  tag: string
  location: string
  date: string
  end_date: string | null
  description: string
  /** One item per line. */
  program: string
  image_url: string | null
  gallery: string[]
  tier: string
  max_attendees: number
  show_on_main: boolean
  show_in_club: boolean
  /** 0 = free. */
  price_chf: number
  discount_price_chf: number | null
  /** 'engage' for events copied by the import. */
  imported_from: string | null
  attendees: number
}

export type EventInput = Partial<Omit<AdminEvent, 'id' | 'attendees' | 'imported_from'>>

export interface Attendee {
  userId: string
  name: string
  email: string
  registeredAt: string | null
  amountPaid: number
  /** The admin who added this person by hand, else null. */
  addedBy: string | null
}

export interface Member {
  userId: string
  name: string
  email: string
}

export interface ImportResult {
  imported: number
  skipped: number
  attendees: number
}

function unwrap<T>(res: { data?: any }): T {
  if (!res.data?.success) throw new Error(typeof res.data?.error === 'string' && res.data.error ? res.data.error : 'failed')
  return res.data.data as T
}

const enc = encodeURIComponent

export async function fetchEvents(): Promise<AdminEvent[]> {
  const list = unwrap<AdminEvent[]>(await api.get('/events/admin'))
  return (Array.isArray(list) ? list : []).map((e) => ({
    ...e,
    gallery: Array.isArray(e.gallery) ? e.gallery : [],
    program: e.program ?? '',
    show_in_club: e.show_in_club === true,
    show_on_main: e.show_on_main === true,
    price_chf: Number(e.price_chf) || 0,
    discount_price_chf: e.discount_price_chf == null ? null : Number(e.discount_price_chf),
    attendees: Number(e.attendees) || 0,
  }))
}

export async function saveEvent(id: string | null, input: EventInput): Promise<void> {
  unwrap(id ? await api.put(`/events/admin/${enc(id)}`, input) : await api.post('/events/admin', input))
}

/** For good, with its registrations. Refused (event_paid) while someone still on it has paid. */
export async function deleteEvent(id: string): Promise<void> {
  unwrap(await api.delete(`/events/admin/${enc(id)}`))
}

export async function fetchAttendees(eventId: string): Promise<Attendee[]> {
  return unwrap<Attendee[]>(await api.get(`/events/admin/${enc(eventId)}/attendees`))
}

export async function addAttendee(eventId: string, userId: string): Promise<void> {
  unwrap(await api.post(`/events/admin/${enc(eventId)}/attendees`, { userId }))
}

/** `paid`: the place was paid for; the refund, if any, is done in Stripe. */
export async function removeAttendee(eventId: string, userId: string): Promise<{ paid: boolean }> {
  return unwrap<{ paid: boolean }>(await api.delete(`/events/admin/${enc(eventId)}/attendees/${enc(userId)}`))
}

export async function fetchMembers(): Promise<Member[]> {
  const list = unwrap<Member[]>(await api.get('/events/admin/members'))
  return Array.isArray(list) ? list : []
}

export async function importFromEngage(): Promise<ImportResult> {
  return unwrap<ImportResult>(await api.post('/events/admin/import-engage'))
}

const OWN_ERRORS: Record<string, string> = {
  members_unavailable: 'adminStore.events.errors.membersUnavailable',
  engage_unavailable: 'adminStore.events.errors.engageUnavailable',
  already_registered: 'adminStore.events.errors.alreadyRegistered',
  not_member: 'adminStore.events.errors.notMember',
  event_paid: 'adminStore.events.errors.deletePaid',
  event_collectible: 'adminStore.events.errors.deleteCollectible',
  main_site_columns_missing: 'adminStore.events.errors.notReady',
}

/** A message for a failed call: this section's own codes first, then the common failures. */
export function eventsError(err: unknown, t: (key: string) => string, fallbackKey = 'adminStore.common.saveFailed'): string {
  const own = OWN_ERRORS[apiError(err) || '']
  return own ? t(own) : errorText(err, t, fallbackKey)
}
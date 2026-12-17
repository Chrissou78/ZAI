/*
 * The /ski-request form. zai does not sell skis online: a visitor asks for one,
 * the club stores the request and e-mails the team. Same rules as the club's
 * validateSkiRequest, so the visitor sees a problem before sending.
 */

export const WHATSAPP_URL = 'https://wa.me/41819364455'

export interface SkiRequestInput {
  name: string
  email: string
  phone: string
  /** Product slug of a live ski. */
  ski: string
}

export type SkiField = keyof SkiRequestInput

export const SKI_FIELDS: SkiField[] = ['name', 'email', 'phone', 'ski']

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RE = /^\+?[0-9 ().\/-]{5,40}$/
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** The fields that would be refused, in form order. */
export function skiRequestProblems(v: SkiRequestInput): SkiField[] {
  const name = v.name.trim()
  const email = v.email.trim()
  const phone = v.phone.trim()
  const bad: SkiField[] = []
  if (!name || name.length > 120) bad.push('name')
  if (!EMAIL_RE.test(email) || email.length > 200) bad.push('email')
  if (!PHONE_RE.test(phone) || (phone.match(/[0-9]/g) || []).length < 5) bad.push('phone')
  if (!v.ski || v.ski.length > 80 || !SLUG_RE.test(v.ski)) bad.push('ski')
  return bad
}
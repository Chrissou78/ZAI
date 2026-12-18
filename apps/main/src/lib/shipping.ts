/*
 * Delivery zones and fees of the main-site shop (design v2 Shipping page, owner
 * decision 2026-12-14). Mirror of api/_lib/shippingRates.js for display — the club
 * API decides the fee. Keep in step (tests/api/shippingParity.test.js).
 */

export type ZoneId = 'CH' | 'EU' | 'WORLD'

export interface Zone {
  fee: number
  freeFrom: number
  days: number
  carrier: string
}

export const SHIPPING_ZONES: Record<ZoneId, Zone> = {
  CH: { fee: 9, freeFrom: 500, days: 7, carrier: 'Planzer / Swiss Post' },
  EU: { fee: 35, freeFrom: 500, days: 7, carrier: 'Würth Logistik' },
  WORLD: { fee: 50, freeFrom: 1200, days: 14, carrier: 'Würth Logistik' },
}

export const HOME_COUNTRIES: string[] = ['CH', 'LI']

export const EUROPE_COUNTRIES: string[] = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU',
  'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
  'NO', 'IS', 'GB', 'AD', 'MC', 'SM', 'VA',
]

/** Countries under Swiss sanctions: no deliveries (owner may adjust). */
export const BLOCKED_COUNTRIES: string[] = ['BY', 'IR', 'KP', 'RU', 'SY']

// ISO 3166-1 alpha-2, without uninhabited territories (AQ BV GS HM TF UM).
const ISO = `AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ
CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR
GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP
KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS
MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS
RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ
UA UG US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW`.split(/\s+/)

export const SHIPPABLE_COUNTRIES: string[] = ISO.filter((cc) => !BLOCKED_COUNTRIES.includes(cc)).sort()
const SHIPPABLE = new Set(SHIPPABLE_COUNTRIES)

export function zoneFor(cc: string | null | undefined): ZoneId | null {
  if (typeof cc !== 'string' || !SHIPPABLE.has(cc)) return null
  if (HOME_COUNTRIES.includes(cc)) return 'CH'
  if (EUROPE_COUNTRIES.includes(cc)) return 'EU'
  return 'WORLD'
}

/** Delivery fee in CHF for this country and goods subtotal; null where we do not ship. */
export function shippingFor(cc: string | null | undefined, subtotal: number): number | null {
  const z = zoneFor(cc)
  if (!z) return null
  const { fee, freeFrom } = SHIPPING_ZONES[z]
  return Number(subtotal) >= freeFrom ? 0 : fee
}

const SWISS_RE = /^\d{4}$/
const GENERIC_RE = /^[A-Za-z0-9][A-Za-z0-9 -]{0,8}[A-Za-z0-9]$/

export function postcodeRequired(cc: string | null | undefined): boolean {
  const z = zoneFor(cc)
  return z === 'CH' || (z === 'EU' && cc !== 'IE')
}

export function postcodeOk(cc: string | null | undefined, postcode: unknown): boolean {
  const v = typeof postcode === 'string' ? postcode.trim() : ''
  if (zoneFor(cc) === 'CH') return SWISS_RE.test(v)
  if (!v) return !postcodeRequired(cc)
  return GENERIC_RE.test(v)
}

export function countryName(cc: string): string {
  try {
    const n = new Intl.DisplayNames(['en'], { type: 'region' }).of(cc)
    return n && n !== cc && !/unknown/i.test(n) ? n : cc
  } catch {
    return cc
  }
}

export function countryOptions(): { code: string; name: string }[] {
  const rest = SHIPPABLE_COUNTRIES.filter((c) => c !== 'CH')
    .map((code) => ({ code, name: countryName(code) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
  return [{ code: 'CH', name: countryName('CH') }, ...rest]
}

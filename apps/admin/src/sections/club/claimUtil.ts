import type { Tone } from '../../ui/Badge'
import type { ClaimRequest, ClaimStatus } from './claimsApi'

const TONES: Record<ClaimStatus, Tone> = { pending: 'warn', minting: 'accent', validated: 'ok', rejected: 'danger', error: 'danger' }

export const claimTone = (status: ClaimStatus): Tone => TONES[status] ?? 'muted'

/** The Experience Card is a membership card, not a picked product: it resolves by itself. */
export function isExperienceCardClaim(claim: Pick<ClaimRequest, 'productName'>): boolean {
  const n = (claim.productName || '').toLowerCase()
  return n.includes('experience') && n.includes('card')
}

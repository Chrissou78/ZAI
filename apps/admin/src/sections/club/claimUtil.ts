import type { Tone } from '../../ui/Badge'
import type { ClaimRequest, ClaimStatus } from './claimsApi'

const TONES: Record<ClaimStatus, Tone> = { pending: 'warn', minting: 'accent', validated: 'ok', rejected: 'danger', error: 'danger' }

export const claimTone = (status: ClaimStatus): Tone => TONES[status] ?? 'muted'

interface HasRwaId {
  rwaId: string
}

/**
 * The product a claim starts out selected for. The select can only show an option that
 * exists, so the claim's own product id is kept only when it is among the loaded options;
 * otherwise nothing is selected and the admin must choose. An Experience Card claim
 * uses the resolved card.
 */
export function initialRwaId(claim: Pick<ClaimRequest, 'productId' | 'productName'>, options: HasRwaId[], card: HasRwaId | null): string {
  if (isExperienceCardClaim(claim)) return card?.rwaId || ''
  return claim.productId && options.some((o) => o.rwaId === claim.productId) ? claim.productId : ''
}

/** Validate needs a product the admin can see selected (never a hidden leftover id). */
export function canValidate(args: {
  isCard: boolean
  rwaId: string
  options: HasRwaId[]
  card: HasRwaId | null
  busy: boolean
}): boolean {
  if (args.busy || !args.rwaId) return false
  return args.isCard ? args.card?.rwaId === args.rwaId : args.options.some((o) => o.rwaId === args.rwaId)
}

/** The Experience Card is a membership card, not a picked product: it resolves by itself. */
export function isExperienceCardClaim(claim: Pick<ClaimRequest, 'productName'>): boolean {
  const n = (claim.productName || '').toLowerCase()
  return n.includes('experience') && n.includes('card')
}

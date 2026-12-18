import { apiError, errorKey, errorText } from '../../lib/errors'
import type { Tone } from '../../ui/Badge'
import type { ClaimRequest, ClaimStatus, ValidateResult } from './claimsApi'

type Translate = (key: string) => string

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
  /** A validate did not queue a mint and the claim was not seen 'pending' again since. */
  held?: boolean
}): boolean {
  if (args.busy || args.held || !args.rwaId) return false
  return args.isCard ? args.card?.rwaId === args.rwaId : args.options.some((o) => o.rwaId === args.rwaId)
}

/** How long a claim must sit in 'minting' without an NFT id before it counts as stuck. */
export const STUCK_MINTING_MS = 15 * 60 * 1000

/**
 * A 'minting' claim whose mint never started: no NFT id (the mint service never queued it,
 * so neither the webhook nor reconcile can settle it) and unchanged for over 15 minutes.
 * One with an NFT id, or a fresh one, may still land: rejecting it then would be overturned
 * by the webhook validating it.
 */
export function isStuckMinting(claim: Pick<ClaimRequest, 'status' | 'nftId' | 'updatedAt'>, now: number = Date.now()): boolean {
  if (claim.status !== 'minting' || claim.nftId) return false
  const since = new Date(claim.updatedAt).getTime()
  return Number.isFinite(since) && now - since > STUCK_MINTING_MS
}

/**
 * What the review dialog offers for a claim. A pending claim can be validated or rejected.
 * A 'minting' claim can only be rejected, behind a warning, and only when it is stuck
 * (isStuckMinting); any other minting claim offers nothing until its mint finishes.
 * Validated, rejected and error claims offer nothing.
 */
export function claimActions(
  claim: Pick<ClaimRequest, 'status' | 'nftId' | 'updatedAt'>,
  now: number = Date.now(),
): { validate: boolean; reject: boolean } {
  if (claim.status === 'pending') return { validate: true, reject: true }
  if (isStuckMinting(claim, now)) return { validate: false, reject: true }
  return { validate: false, reject: false }
}

/** Why a reject failed, in the admin's language; the server refuses a claim whose mint is queued. */
export function rejectErrorText(err: unknown, t: Translate): string {
  if (apiError(err) === 'mint_in_progress') return t('admin.errors.mintInProgress')
  return errorText(err, t, 'admin.errors.rejectionFailed')
}

/**
 * After a validate that did not queue a mint, Validate may be pressed again only when the
 * reloaded claim is still 'pending'. Anything else (minting, a status that could not be
 * reloaded) keeps it off, so a mint that may be running is never started twice.
 */
export function canRetryValidate(reloaded: ClaimStatus | null | undefined): boolean {
  return reloaded === 'pending'
}

/**
 * Why a validate call failed, in the admin's language. A timeout, a lost connection, a
 * gateway timeout or a conflict (another validation took the claim) may all mean a mint is
 * running, so they say so instead of inviting a retry.
 */
export function validateErrorText(err: unknown, t: Translate): string {
  const status: number | undefined = (err as any)?.response?.status
  // The mint was queued but the claim was rejected meanwhile: it needs a person.
  if (apiError(err) === 'claim_changed') return t('admin.errors.claimChanged')
  if (status === 409 || status === 504 || errorKey(err) === 'admin.errors.unreachable') return t('admin.errors.mintMayBeRunning')
  return errorText(err, t, 'admin.errors.validationFailed')
}

/**
 * What to tell the admin when a validate answered but no mint was queued, in their language
 * and never the mint service's own English text. Its 401/403/404 concern the server's own
 * access to the mint service, not the admin's, so only a busy (429) or broken (5xx) service
 * is described by status. An unanswered mint (uncertain) may be running.
 */
export function mintFailureText(
  result: Pick<ValidateResult, 'mintError' | 'mintStatus' | 'uncertain'>,
  t: (key: string, opts?: Record<string, unknown>) => string,
): string {
  if (result.uncertain) return t('admin.errors.mintMayBeRunning')
  let reason: string
  if (result.mintError === 'No wallet on file for this user') reason = t('admin.errors.noWallet')
  else {
    const s = result.mintStatus
    const err = s === 429 || (s !== undefined && s >= 500) ? { response: { status: s } } : undefined
    reason = errorText(err, t, 'admin.errors.mintRejected')
  }
  return t('admin.errors.mintStartFailed', { error: reason })
}

/** The Experience Card is a membership card, not a picked product: it resolves by itself. */
export function isExperienceCardClaim(claim: Pick<ClaimRequest, 'productName'>): boolean {
  const n = (claim.productName || '').toLowerCase()
  return n.includes('experience') && n.includes('card')
}

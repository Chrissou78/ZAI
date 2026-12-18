import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '../../ui/Badge'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { Dialog } from '../../ui/Dialog'
import { Field } from '../../ui/Field'
import { useToast } from '../../ui/Toast'
import {
  fetchClaim,
  fetchClaimable,
  fetchExperienceCard,
  rejectClaim,
  validateClaim,
  type ClaimableProduct,
  type ClaimRequest,
  type ExperienceCard,
} from './claimsApi'
import {
  canRetryValidate,
  canValidate,
  claimActions,
  claimTone,
  initialRwaId,
  isExperienceCardClaim,
  mintFailureText,
  rejectErrorText,
  validateErrorText,
} from './claimUtil'
import ProductThumb from './ProductThumb'
import ProofImage from './ProofImage'
import './claims.css'

interface Props {
  claim: ClaimRequest
  /** Catalog picture for the claimed product, if one was found. */
  productImage: string
  onClose: () => void
  /** Something changed on the server: reload the list. Pass close to also close the dialog. */
  onChanged: (close: boolean) => void
  onZoom: () => void
}

export default function ClaimReviewDialog({ claim, productImage, onClose, onChanged, onZoom }: Props) {
  const { t, i18n } = useTranslation()
  const toast = useToast()
  // The claim as last seen: reloaded after a validate that did not queue a mint, or a
  // reject the server refused.
  const [live, setLive] = useState<ClaimRequest>(claim)
  const status = live.status
  // Validate stays off after such a validate until the reloaded claim is 'pending' again.
  const [held, setHeld] = useState(false)
  const pending = status === 'pending'
  const actions = claimActions(live)
  // A stuck 'minting' claim can only be rejected, after a warning about checking the wallet.
  const stuck = actions.reject && !actions.validate
  // Any other 'minting' claim offers nothing: its mint may still land.
  const mintRunning = status === 'minting' && !actions.reject
  const isCard = isExperienceCardClaim(claim)

  const [products, setProducts] = useState<ClaimableProduct[]>([])
  const [card, setCard] = useState<ExperienceCard | null>(null)
  const [optionsFailed, setOptionsFailed] = useState(false)
  const [optionsLoading, setOptionsLoading] = useState(pending)
  // Always a visible selection: set from the loaded options, never from the raw claim.
  const [rwaId, setRwaId] = useState('')
  const [note, setNote] = useState(claim.adminNote || '')
  const [noteError, setNoteError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [confirmingReject, setConfirmingReject] = useState(false)

  // What can be minted: the Experience Card resolves by itself, anything else is picked.
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!pending) return
    let cancelled = false
    setOptionsLoading(true)
    setOptionsFailed(false)
    if (isCard) {
      fetchExperienceCard()
        .then((c) => {
          if (cancelled) return
          if (!c?.rwaId) {
            setOptionsFailed(true)
            return
          }
          setCard(c)
          setRwaId(initialRwaId(claim, [], c))
        })
        .catch(() => {
          if (!cancelled) setOptionsFailed(true)
        })
        .finally(() => {
          if (!cancelled) setOptionsLoading(false)
        })
    } else {
      fetchClaimable()
        .then((list) => {
          if (cancelled) return
          setProducts(list)
          setRwaId((current) => (list.some((o) => o.rwaId === current) ? current : initialRwaId(claim, list, null)))
        })
        .catch(() => {
          if (!cancelled) setOptionsFailed(true)
        })
        .finally(() => {
          if (!cancelled) setOptionsLoading(false)
        })
    }
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claim.id, attempt])

  const submitted = (() => {
    const d = new Date(claim.createdAt)
    return isNaN(d.getTime()) ? '—' : new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(d)
  })()

  const picked = products.find((p) => p.rwaId === rwaId)
  const mintImage = isCard ? card?.image || productImage : picked?.image || ''
  const mintName = isCard ? card?.name || '' : picked?.name || ''
  const ready = canValidate({ isCard, rwaId, options: products, card, busy, held })

  /**
   * After a validate that did not queue a mint, the outcome on the server is not known for
   * sure (a timeout, a conflict, a refusal). Validate stays off and the claim is reloaded:
   * only a claim that is 'pending' again may be validated again. If the reload fails it
   * stays off, and the admin reopens the claim later.
   */
  const recheck = async () => {
    setHeld(true)
    try {
      const fresh = await fetchClaim(claim.id)
      if (fresh) setLive(fresh)
      setHeld(!canRetryValidate(fresh?.status))
    } catch {
      // Stays held.
    }
    onChanged(false)
  }

  const validate = async () => {
    setError(null)
    setBusy(true)
    try {
      const result = await validateClaim(claim.id, { rwaId, adminNote: note })
      setConfirming(false)
      if (result.queued) {
        // Minting runs in the background; the claim turns validated when it confirms.
        toast(t('admin.claim.mintQueued'))
        onChanged(true)
      } else {
        setError(mintFailureText(result, t))
        await recheck()
      }
    } catch (e) {
      setConfirming(false)
      setError(validateErrorText(e, t))
      await recheck()
    } finally {
      setBusy(false)
    }
  }

  const doReject = async () => {
    setError(null)
    setBusy(true)
    try {
      await rejectClaim(claim.id, { adminNote: note.trim() })
      setConfirmingReject(false)
      toast(t('admin.claim.rejectedToast'))
      onChanged(true)
    } catch (e) {
      setConfirmingReject(false)
      setError(rejectErrorText(e, t))
      // The server may know better (e.g. the mint was queued meanwhile): show the claim as it is.
      if (stuck) {
        try {
          const fresh = await fetchClaim(claim.id)
          if (fresh) setLive(fresh)
        } catch {
          // Keep what is shown.
        }
        onChanged(false)
      }
    } finally {
      setBusy(false)
    }
  }

  /** A note is required. A pending claim is rejected at once; a 'minting' one after a warning. */
  const reject = async () => {
    if (!note.trim()) {
      setNoteError(t('admin.claim.noteRequired'))
      return
    }
    setNoteError(null)
    if (stuck) setConfirmingReject(true)
    else await doReject()
  }

  return (
    <>
      <Dialog
        wide
        title={t('admin.modal.reviewTitle')}
        onClose={() => {
          if (!busy) onClose()
        }}
        footer={
          actions.reject ? (
            <>
              {error && (
                <p className="m-error c-foot-msg" role="alert">
                  {error}
                </p>
              )}
              <button type="button" className="btn" onClick={reject} disabled={busy}>
                {t('admin.claim.reject')}
              </button>
              {actions.validate && (
                <button type="button" className="btn btn--primary" onClick={() => setConfirming(true)} disabled={!ready}>
                  {busy ? t('admin.claim.processing') : t('admin.claim.validateAndMint')}
                </button>
              )}
            </>
          ) : undefined
        }
      >
        <div className="c-review">
          <div className="c-review__side">
            <button type="button" className="c-proofbox" onClick={onZoom} aria-label={t('admin.claim.clickToZoom')}>
              <ProofImage claimId={claim.id} alt={t('admin.claim.proofAlt')} className="c-proofbox__img" priority />
            </button>
            <p className="m-dim">{t('admin.claim.proofOfPurchase')} · {t('admin.claim.clickToZoom')}</p>
          </div>

          <div className="c-review__main">
            <div className="c-prod">
              <ProductThumb src={productImage} name={claim.productName} size={56} />
              <div className="c-prod__text">
                <p className="c-prod__name">{claim.productName || t('admin.list.unnamedProduct')}</p>
                <p className="m-dim">{t('admin.list.submitted', { date: submitted })}</p>
                <p className="m-dim">
                  {t('admin.claim.claimId')} <span className="m-mono">{claim.id}</span>
                </p>
              </div>
              <Badge tone={claimTone(status)}>{t(`admin.status.${status}`)}</Badge>
            </div>

            <div>
              <p className="m-label">{t('admin.claim.submittedBy')}</p>
              <p className="c-strong">{claim.userName || claim.userId}</p>
              {claim.userEmail && (
                <p className="m-dim">
                  <a href={`mailto:${claim.userEmail}`}>{claim.userEmail}</a>
                </p>
              )}
              <p className="m-dim m-mono">{claim.userId}</p>
            </div>

            {!pending && (
              <div className="m-note">
                {claim.adminNote && <p>{t('admin.claim.note', { note: claim.adminNote })}</p>}
                {claim.mintTx && (
                  <p className="m-mono c-wrap">
                    {t('admin.claim.mintTx')} {claim.mintTx}
                  </p>
                )}
                {!claim.adminNote && !claim.mintTx && <p>{t('admin.claim.status', { status: t(`admin.status.${status}`) })}</p>}
                {mintRunning && <p>{t('admin.claim.mintInProgress')}</p>}
              </div>
            )}

            {pending && (
              <>
                {isCard ? (
                  <div>
                    <p className="m-label">{t('admin.claim.productToMint')}</p>
                    <div className="c-prod c-prod--flat">
                      <ProductThumb src={mintImage} name={card?.name} size={36} />
                      <div className="c-prod__text">
                        <p className="c-strong">{card?.name || (optionsLoading ? t('admin.app.loading') : t('admin.claim.experienceCardName'))}</p>
                        <p className="m-dim">{t('admin.claim.membershipCardAuto')}</p>
                      </div>
                    </div>
                    {optionsFailed && (
                      <div className="c-retry">
                        <p className="m-error" role="alert">
                          {t('admin.errors.cardFailed')}
                        </p>
                        <button type="button" className="btn btn--sm" onClick={() => setAttempt((n) => n + 1)}>
                          {t('admin.app.retry')}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <Field label={t('admin.claim.selectProductToMint')}>
                    <select value={rwaId} onChange={(e) => setRwaId(e.target.value)} disabled={busy || optionsLoading}>
                      <option value="">{t('admin.claim.selectProductPlaceholder')}</option>
                      {products.map((p) => (
                        <option key={p.rwaId} value={p.rwaId}>
                          {p.name}
                          {p.price ? ` · ${p.currency || 'CHF'} ${p.price}` : ''}
                          {p.hidden ? ` (${t('admin.productOrder.disabledBadge')})` : ''}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
                {!isCard && optionsFailed && (
                  <div className="c-retry">
                    <p className="m-error" role="alert">
                      {t('admin.errors.productsFailed')}
                    </p>
                    <button type="button" className="btn btn--sm" onClick={() => setAttempt((n) => n + 1)}>
                      {t('admin.app.retry')}
                    </button>
                  </div>
                )}
                {!isCard && !optionsFailed && !optionsLoading && claim.productId && !products.some((o) => o.rwaId === claim.productId) && (
                  <p className="m-dim">{t('admin.claim.productNotListed')}</p>
                )}
                {!isCard && picked && (
                  <div className="c-prod c-prod--flat">
                    <ProductThumb src={picked.image} name={picked.name} size={36} />
                    <p className="c-strong">{picked.name}</p>
                  </div>
                )}
              </>
            )}

            {actions.reject && (
              <Field label={t('admin.claim.adminNoteLabel')} hint={t('admin.claim.noteHint')} error={noteError}>
                <textarea
                  value={note}
                  onChange={(e) => {
                    setNote(e.target.value)
                    if (noteError) setNoteError(null)
                  }}
                  placeholder={t('admin.claim.notePlaceholder')}
                  maxLength={500}
                  disabled={busy}
                />
              </Field>
            )}

            {!actions.reject && error && (
              <p className="m-error" role="alert">
                {error}
              </p>
            )}
          </div>
        </div>
      </Dialog>

      {confirming && (
        <ConfirmDialog
          title={t('admin.claim.confirmTitle')}
          body={t('admin.claim.confirmBody', { product: mintName })}
          confirmLabel={t('admin.claim.validateAndMint')}
          onConfirm={validate}
          onCancel={() => setConfirming(false)}
        />
      )}

      {confirmingReject && (
        <ConfirmDialog
          danger
          title={t('admin.claim.rejectMintingTitle')}
          body={t('admin.claim.rejectMintingBody')}
          confirmLabel={t('admin.claim.reject')}
          onConfirm={doReject}
          onCancel={() => setConfirmingReject(false)}
        />
      )}
    </>
  )
}

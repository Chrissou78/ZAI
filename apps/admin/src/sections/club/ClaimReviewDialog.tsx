import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '../../ui/Badge'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { Dialog } from '../../ui/Dialog'
import { Field } from '../../ui/Field'
import { useToast } from '../../ui/Toast'
import {
  claimError,
  fetchClaimable,
  fetchExperienceCard,
  rejectClaim,
  validateClaim,
  type ClaimableProduct,
  type ClaimRequest,
  type ExperienceCard,
} from './claimsApi'
import { claimTone, isExperienceCardClaim } from './claimUtil'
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
  const pending = claim.status === 'pending'
  const isCard = isExperienceCardClaim(claim)

  const [products, setProducts] = useState<ClaimableProduct[]>([])
  const [card, setCard] = useState<ExperienceCard | null>(null)
  const [rwaId, setRwaId] = useState(claim.productId || '')
  const [note, setNote] = useState(claim.adminNote || '')
  const [noteError, setNoteError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)

  // What can be minted: the Experience Card resolves by itself, anything else is picked.
  useEffect(() => {
    if (!pending) return
    let cancelled = false
    if (isCard) {
      fetchExperienceCard()
        .then((c) => {
          if (cancelled || !c?.rwaId) return
          setCard(c)
          setRwaId(c.rwaId)
        })
        .catch(() => {})
    } else {
      fetchClaimable()
        .then((list) => {
          if (!cancelled) setProducts(list)
        })
        .catch(() => {
          if (!cancelled) setError(t('admin.errors.productsFailed'))
        })
    }
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claim.id])

  const submitted = (() => {
    const d = new Date(claim.createdAt)
    return isNaN(d.getTime()) ? '—' : new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(d)
  })()

  const picked = products.find((p) => p.rwaId === rwaId)
  const mintImage = isCard ? card?.image || productImage : picked?.image || ''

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
        setError(t('admin.errors.mintStartFailed', { error: result.mintError || t('admin.errors.unknownError') }))
        onChanged(false)
      }
    } catch (e) {
      setConfirming(false)
      setError(claimError(e, t('admin.errors.validationFailed')))
    } finally {
      setBusy(false)
    }
  }

  const reject = async () => {
    if (!note.trim()) {
      setNoteError(t('admin.claim.noteRequired'))
      return
    }
    setNoteError(null)
    setError(null)
    setBusy(true)
    try {
      await rejectClaim(claim.id, { adminNote: note.trim() })
      toast(t('admin.claim.rejectedToast'))
      onChanged(true)
    } catch (e) {
      setError(claimError(e, t('admin.errors.rejectionFailed')))
    } finally {
      setBusy(false)
    }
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
          pending ? (
            <>
              {error && (
                <p className="m-error c-foot-msg" role="alert">
                  {error}
                </p>
              )}
              <button type="button" className="btn" onClick={reject} disabled={busy}>
                {t('admin.claim.reject')}
              </button>
              <button type="button" className="btn btn--primary" onClick={() => setConfirming(true)} disabled={busy || !rwaId}>
                {busy ? t('admin.claim.processing') : t('admin.claim.validateAndMint')}
              </button>
            </>
          ) : undefined
        }
      >
        <div className="c-review">
          <div className="c-review__side">
            <button type="button" className="c-proofbox" onClick={onZoom} aria-label={t('admin.claim.clickToZoom')}>
              <ProofImage claimId={claim.id} alt={t('admin.claim.proofAlt')} className="c-proofbox__img" />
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
              <Badge tone={claimTone(claim.status)}>{t(`admin.status.${claim.status}`)}</Badge>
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
                {!claim.adminNote && !claim.mintTx && <p>{t('admin.claim.status', { status: t(`admin.status.${claim.status}`) })}</p>}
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
                        <p className="c-strong">{card?.name || t('admin.claim.experienceCardName')}</p>
                        <p className="m-dim">{t('admin.claim.membershipCardAuto')}</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <Field label={t('admin.claim.selectProductToMint')}>
                    <select value={rwaId} onChange={(e) => setRwaId(e.target.value)} disabled={busy}>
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
                {!isCard && picked && (
                  <div className="c-prod c-prod--flat">
                    <ProductThumb src={picked.image} name={picked.name} size={36} />
                    <p className="c-strong">{picked.name}</p>
                  </div>
                )}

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
              </>
            )}

            {!pending && error && (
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
          body={t('admin.claim.confirmBody', { product: (isCard ? card?.name : picked?.name) || claim.productName || '' })}
          confirmLabel={t('admin.claim.validateAndMint')}
          onConfirm={validate}
          onCancel={() => setConfirming(false)}
        />
      )}
    </>
  )
}

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { formatPoints, formatPromoDay, type Promo } from './promoUtil'
import './promoPreview.css'

/**
 * The club's promo popup as a member sees it, preview only: Accept shows the confirmation
 * and claims nothing. Text is shown exactly as typed. Escape closes the preview and nothing
 * else (the editor underneath stays open).
 */
export default function PromoPreview({ promo, onClose }: { promo: Promo; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const [stage, setStage] = useState<'offer' | 'done'>('offer')
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const acceptRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // Capture phase, so the editor dialog underneath never sees this Escape.
      e.stopPropagation()
      e.preventDefault()
      onCloseRef.current()
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      if (opener && document.contains(opener)) opener.focus()
    }
  }, [])

  useEffect(() => {
    acceptRef.current?.focus()
  }, [stage])

  const windowText = t('promo.window', { start: formatPromoDay(promo.startsOn, lang), end: formatPromoDay(promo.endsOn, lang) })

  return createPortal(
    <div className="pr-overlay open" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="pr-modal" role="dialog" aria-modal="true" aria-labelledby="pr-preview-title">
        <button type="button" className="pr-close" onClick={onClose} aria-label={t('promo.close')}>
          &times;
        </button>

        {stage === 'offer' ? (
          <>
            <div className={promo.bannerUrl ? 'pr-banner' : 'pr-banner pr-banner-empty'}>
              {promo.bannerUrl ? (
                <img src={promo.bannerUrl} alt="" />
              ) : (
                <svg width="40" height="40" viewBox="0 0 16 16" fill="#7A222E" aria-hidden="true">
                  <path d="M8 1l2 4.3 4.7.6-3.4 3.3.8 4.8L8 11.7 3.9 14l.8-4.8L1.3 5.9 6 5.3z" />
                </svg>
              )}
            </div>
            <div className="pr-body">
              <div className="pr-window">
                {t('promo.previewPrefix')} &middot; {windowText}
              </div>
              <div className="pr-title" id="pr-preview-title">{promo.title}</div>
              {promo.message && <p className="pr-text">{promo.message}</p>}
              <div className="pr-gift">
                <div className="pr-gift-v">
                  +{formatPoints(promo.points, lang)}
                  <em>{t('promo.pointsUnit')}</em>
                </div>
                <div className="pr-gift-s">{t('promo.giftHint')}</div>
              </div>
            </div>
            <div className="pr-foot">
              <button ref={acceptRef} type="button" className="pr-accept" onClick={() => setStage('done')}>
                {t('promo.accept')}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="pr-done">
              <div className="pr-ring">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#7A222E" strokeWidth="1.5" aria-hidden="true">
                  <path d="M4 12.5l5.5 5.5L20 7" />
                </svg>
              </div>
              <div className="pr-done-t" id="pr-preview-title">{t('promo.previewDoneTitle')}</div>
              <div className="pr-done-s">{t('promo.previewDoneText')}</div>
              <div className="pr-done-b">+{formatPoints(promo.points, lang)}</div>
              <div className="pr-done-bl">{t('promo.previewBalanceLabel')}</div>
            </div>
            <div className="pr-foot">
              <button ref={acceptRef} type="button" className="pr-accept" onClick={onClose}>
                {t('promo.back')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  )
}

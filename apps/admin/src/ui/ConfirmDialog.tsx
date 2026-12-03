import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Dialog } from './Dialog'

/**
 * Replaces window.confirm(). If onConfirm returns a promise the buttons stay
 * disabled until it settles; the caller closes the dialog (usually inside
 * onConfirm). For a dangerous action the initial focus is on Cancel.
 */
export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  danger,
  onConfirm,
  onCancel,
}: {
  title: ReactNode
  body: ReactNode
  confirmLabel: ReactNode
  danger?: boolean
  onConfirm: () => void | Promise<unknown>
  onCancel: () => void
}) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)

  const confirm = async () => {
    const result = onConfirm()
    if (result && typeof (result as Promise<unknown>).then === 'function') {
      setBusy(true)
      try {
        await result
      } finally {
        setBusy(false)
      }
    }
  }

  return (
    <Dialog
      title={title}
      onClose={() => {
        if (!busy) onCancel()
      }}
      footer={
        <>
          <button type="button" className="btn" onClick={onCancel} disabled={busy} data-autofocus={danger ? '' : undefined}>
            {t('admin.app.cancel')}
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn--danger' : 'btn--primary'}`}
            onClick={confirm}
            disabled={busy}
            aria-busy={busy || undefined}
            data-autofocus={danger ? undefined : ''}
          >
            {busy && <span className="spinner" style={{ width: 14, height: 14, borderColor: 'rgba(255,255,255,.4)', borderTopColor: '#fff' }} />}
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="confirm__body">{body}</div>
    </Dialog>
  )
}

import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { mainAsset } from '../../lib/mainAsset'
import { Field } from '../../ui/Field'
import { describeError, readAsDataUri, uploadImage } from './shopApi'

/** An image address with a preview and an Upload button (JPG/PNG/WebP up to 8 MB). */
export function ImageField({
  label,
  value,
  onChange,
  onError,
  onBusy,
  onRemove,
  placeholder,
}: {
  label: string
  value: string
  onChange: (url: string) => void
  /** Receives an already-translated message when an upload fails. */
  onError: (message: string) => void
  /** Lets the form keep Save disabled while a file is uploading. */
  onBusy?: (busy: boolean) => void
  /** Shows a Remove button next to Upload. */
  onRemove?: () => void
  placeholder?: string
}) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const mark = (b: boolean) => {
    setBusy(b)
    onBusy?.(b)
  }

  const upload = async (file: File | undefined) => {
    if (!file) return
    mark(true)
    try {
      onChange(await uploadImage(await readAsDataUri(file)))
    } catch (e) {
      onError(describeError(e, t, 'adminStore.dealForm.imageUploadFailed'))
    } finally {
      mark(false)
    }
  }

  return (
    <div className="m-imgrow">
      <div className="m-imgprev">{value.trim() ? <img src={mainAsset(value)} alt="" /> : <span>{t('adminStore.shop.editor.noImage')}</span>}</div>
      <div className="m-imgfields">
        <Field label={label}>
          <input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        </Field>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          aria-label={t('adminStore.shop.editor.upload')}
          onChange={(e) => {
            upload(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <div className="m-imgactions">
          <button type="button" className="btn btn--sm" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? t('adminStore.shop.editor.uploading') : t('adminStore.shop.editor.upload')}
          </button>
          {onRemove && (
            <button type="button" className="btn btn--sm btn--ghost" disabled={busy} onClick={onRemove}>
              {t('adminStore.shop.editor.removeImage')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CloseIcon } from './icons'

type Kind = 'ok' | 'error'
type Item = { id: number; msg: string; kind: Kind }
type Show = (msg: string, kind?: Kind) => void

const ToastContext = createContext<Show>(() => {})

const LIFETIME: Record<Kind, number> = { ok: 4000, error: 8000 }

/** Short confirmations ("Saved") and failures, announced to screen readers. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [items, setItems] = useState<Item[]>([])
  const next = useRef(1)
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>())

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id)
    if (timer) clearTimeout(timer)
    timers.current.delete(id)
    setItems((list) => list.filter((i) => i.id !== id))
  }, [])

  const show = useCallback<Show>(
    (msg, kind = 'ok') => {
      const id = next.current++
      setItems((list) => [...list.slice(-3), { id, msg, kind }])
      timers.current.set(id, setTimeout(() => dismiss(id), LIFETIME[kind]))
    },
    [dismiss],
  )

  useEffect(() => {
    const all = timers.current
    return () => all.forEach((timer) => clearTimeout(timer))
  }, [])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <section className="toasts" aria-label={t('admin.app.notifications')} aria-live="polite" aria-relevant="additions">
        {items.map((item) => (
          <div key={item.id} className={`toast toast--${item.kind}`}>
            <span className="toast__dot" aria-hidden="true" />
            <span className="toast__msg">{item.msg}</span>
            <button type="button" className="toast__close" onClick={() => dismiss(item.id)} aria-label={t('admin.app.dismiss')}>
              <CloseIcon size={14} />
            </button>
          </div>
        ))}
      </section>
    </ToastContext.Provider>
  )
}

export function useToast(): Show {
  return useContext(ToastContext)
}

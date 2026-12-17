import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { formatLocal, minuteOptions, monthGrid, parseLocal, shiftMonth, type DateTimeParts } from './dateTime'

const HOURS = Array.from({ length: 24 }, (_, i) => i)
const pad = (n: number) => String(n).padStart(2, '0')

function nowParts(): DateTimeParts {
  const n = new Date()
  return { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate(), h: n.getHours(), min: n.getMinutes() - (n.getMinutes() % 5) }
}

/**
 * A date-and-time picker with Clear, Today and Done, in place of the browser's own popup
 * (which cannot take a Done button). The value is the datetime-local string the forms
 * already use ("2026-12-18T13:14", or "" for none). Changes apply only on Done; Escape or a
 * click outside leaves the value as it was. It opens below the field, inside the form, so a
 * scrolling dialog never clips it.
 */
export function DateTimeField({
  value,
  onChange,
  id,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
}: {
  value: string
  onChange: (value: string) => void
  id?: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean
}) {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<DateTimeParts>(() => parseLocal(value) ?? nowParts())
  const [view, setView] = useState(() => ({ y: draft.y, m: draft.m }))
  const root = useRef<HTMLDivElement>(null)
  const grid = useRef<HTMLDivElement>(null)

  const current = parseLocal(value)
  const shown = current
    ? new Date(current.y, current.m - 1, current.d, current.h, current.min).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' })
    : t('admin.dateTime.pick')

  const start = () => {
    const d = parseLocal(value) ?? nowParts()
    setDraft(d)
    setView({ y: d.y, m: d.m })
    setOpen(true)
  }
  const close = () => setOpen(false)
  const done = () => {
    onChange(formatLocal(draft))
    close()
  }

  // A click outside cancels, like Escape.
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) close()
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  // Keep the chosen hour and minute in view and the chosen day focusable.
  useEffect(() => {
    if (!open) return
    // Scroll only the hour and minute columns: scrollIntoView would move the dialog too.
    root.current?.querySelectorAll<HTMLElement>('.dtf__opt--on').forEach((el) => {
      const col = el.parentElement
      if (col) col.scrollTop = el.offsetTop - (col.clientHeight - el.offsetHeight) / 2 // the column is the offsetParent
    })
    // Then bring the whole panel, Done included, into view with the least scrolling.
    root.current?.querySelector('.dtf__panel')?.scrollIntoView({ block: 'nearest' })
  }, [open])

  const weekdays = useMemo(() => {
    const f = new Intl.DateTimeFormat(i18n.language, { weekday: 'short' })
    return Array.from({ length: 7 }, (_, i) => f.format(new Date(2026, 5, 1 + i))) // 1 Jun 2026 is a Monday
  }, [i18n.language])
  const monthLabel = new Date(view.y, view.m - 1, 1).toLocaleDateString(i18n.language, { month: 'long', year: 'numeric' })
  const today = nowParts()
  const cells = monthGrid(view.y, view.m)

  const moveDay = (by: number) => {
    const n = new Date(draft.y, draft.m - 1, draft.d + by)
    const next = { ...draft, y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate() }
    setDraft(next)
    setView({ y: next.y, m: next.m })
    requestAnimationFrame(() => grid.current?.querySelector<HTMLElement>('.dtf__day--on')?.focus())
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation() // do not also close the surrounding dialog
      close()
    } else if (e.key === 'Enter' && (e.target as HTMLElement).tagName !== 'BUTTON') {
      e.preventDefault()
      done()
    }
  }
  const onGridKey = (e: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    if (by) {
      e.preventDefault()
      moveDay(by)
    }
  }

  const minutes = minuteOptions(draft.min)

  return (
    <div className="dtf" ref={root} onKeyDown={open ? onKey : undefined}>
      <button
        type="button"
        id={id}
        className={`dtf__trigger${current ? '' : ' dtf__trigger--empty'}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-describedby={describedBy}
        aria-invalid={invalid}
        onClick={() => (open ? close() : start())}
      >
        <span>{shown}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="15" rx="2" />
          <path d="M3.5 10h17M8 3v4M16 3v4" />
        </svg>
      </button>

      {open && (
        <div className="dtf__panel" role="dialog" aria-label={t('admin.dateTime.pick')}>
          <div className="dtf__cal">
            <div className="dtf__head">
              <span className="dtf__month">{monthLabel}</span>
              <button type="button" className="btn btn--icon btn--ghost btn--sm" aria-label={t('admin.dateTime.prevMonth')} onClick={() => setView(shiftMonth(view.y, view.m, -1))}>
                ‹
              </button>
              <button type="button" className="btn btn--icon btn--ghost btn--sm" aria-label={t('admin.dateTime.nextMonth')} onClick={() => setView(shiftMonth(view.y, view.m, 1))}>
                ›
              </button>
            </div>
            <div className="dtf__grid" role="grid" ref={grid} onKeyDown={onGridKey}>
              {weekdays.map((w) => (
                <span key={w} className="dtf__wd" role="columnheader">
                  {w}
                </span>
              ))}
              {cells.map((c) => {
                const on = c.y === draft.y && c.m === draft.m && c.d === draft.d
                const isToday = c.y === today.y && c.m === today.m && c.d === today.d
                return (
                  <button
                    key={`${c.y}-${c.m}-${c.d}`}
                    type="button"
                    role="gridcell"
                    tabIndex={on ? 0 : -1}
                    aria-selected={on}
                    className={`dtf__day${c.inMonth ? '' : ' dtf__day--out'}${on ? ' dtf__day--on' : ''}${isToday ? ' dtf__day--today' : ''}`}
                    onClick={() => {
                      setDraft((p) => ({ ...p, y: c.y, m: c.m, d: c.d }))
                      if (!c.inMonth) setView({ y: c.y, m: c.m })
                    }}
                  >
                    {c.d}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="dtf__time">
            <div className="dtf__col" role="listbox" aria-label={t('admin.dateTime.hour')}>
              {HOURS.map((h) => (
                <button key={h} type="button" role="option" aria-selected={h === draft.h} className={`dtf__opt${h === draft.h ? ' dtf__opt--on' : ''}`} onClick={() => setDraft((p) => ({ ...p, h }))}>
                  {pad(h)}
                </button>
              ))}
            </div>
            <div className="dtf__col" role="listbox" aria-label={t('admin.dateTime.minute')}>
              {minutes.map((min) => (
                <button key={min} type="button" role="option" aria-selected={min === draft.min} className={`dtf__opt${min === draft.min ? ' dtf__opt--on' : ''}`} onClick={() => setDraft((p) => ({ ...p, min }))}>
                  {pad(min)}
                </button>
              ))}
            </div>
          </div>

          <div className="dtf__foot">
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => {
                onChange('')
                close()
              }}
            >
              {t('admin.dateTime.clear')}
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => {
                setDraft((p) => ({ ...p, y: today.y, m: today.m, d: today.d }))
                setView({ y: today.y, m: today.m })
              }}
            >
              {t('admin.dateTime.today')}
            </button>
            <button type="button" className="btn btn--primary btn--sm dtf__done" onClick={done}>
              {t('admin.dateTime.done')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

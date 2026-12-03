import { useTranslation } from 'react-i18next'
import type { Kv, TechRow } from './shopApi'
import './main.css'

const LIST_MAX = 100

function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list
  const next = list.slice()
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

function RowTools({ i, n, onMove, onRemove }: { i: number; n: number; onMove: (to: number) => void; onRemove: () => void }) {
  const { t } = useTranslation()
  return (
    <div className="m-rowtools">
      <button type="button" className="btn btn--sm btn--icon" disabled={i === 0} onClick={() => onMove(i - 1)} aria-label={t('adminStore.shop.editor.moveUp')}>
        ↑
      </button>
      <button type="button" className="btn btn--sm btn--icon" disabled={i === n - 1} onClick={() => onMove(i + 1)} aria-label={t('adminStore.shop.editor.moveDown')}>
        ↓
      </button>
      <button type="button" className="btn btn--sm btn--icon" onClick={onRemove} aria-label={t('adminStore.common.remove')} style={{ color: 'var(--danger)' }}>
        ×
      </button>
    </div>
  )
}

export function StringListEditor({ value, onChange, addLabel }: { value: string[]; onChange: (v: string[]) => void; addLabel: string }) {
  return (
    <div className="m-list">
      {value.map((s, i) => (
        <div key={i} className="m-listrow">
          <textarea
            className="control"
            style={{ minHeight: 54, resize: 'vertical' }}
            value={s}
            maxLength={5000}
            onChange={(e) => onChange(value.map((x, j) => (j === i ? e.target.value : x)))}
          />
          <RowTools i={i} n={value.length} onMove={(to) => onChange(move(value, i, to))} onRemove={() => onChange(value.filter((_, j) => j !== i))} />
        </div>
      ))}
      {value.length < LIST_MAX && (
        <button type="button" className="btn btn--sm" onClick={() => onChange([...value, ''])}>
          {addLabel}
        </button>
      )}
    </div>
  )
}

export function KvListEditor({ value, onChange, addLabel }: { value: Kv[]; onChange: (v: Kv[]) => void; addLabel: string }) {
  const { t } = useTranslation()
  const set = (i: number, p: Partial<Kv>) => onChange(value.map((x, j) => (j === i ? { ...x, ...p } : x)))
  return (
    <div className="m-list">
      {value.map((kv, i) => (
        <div key={i} className="m-listrow">
          <input className="control" value={kv.k} maxLength={200} placeholder={t('adminStore.shop.editor.kvKey')} aria-label={t('adminStore.shop.editor.kvKey')} onChange={(e) => set(i, { k: e.target.value })} />
          <input className="control" value={kv.v} maxLength={1000} placeholder={t('adminStore.shop.editor.kvValue')} aria-label={t('adminStore.shop.editor.kvValue')} onChange={(e) => set(i, { v: e.target.value })} />
          <RowTools i={i} n={value.length} onMove={(to) => onChange(move(value, i, to))} onRemove={() => onChange(value.filter((_, j) => j !== i))} />
        </div>
      ))}
      {value.length < LIST_MAX && (
        <button type="button" className="btn btn--sm" onClick={() => onChange([...value, { k: '', v: '' }])}>
          {addLabel}
        </button>
      )}
    </div>
  )
}

/** Strings so a half-typed number never gets rewritten; the parent converts on save. */
export interface TechDraft {
  l: string
  g: string
  w: [string, string, string]
  r: [string, string, string]
}

export const techToDraft = (rows: TechRow[] | null): TechDraft[] =>
  (rows ?? []).map((r) => ({
    l: String(r.l),
    g: String(r.g),
    w: r.w.map(String) as TechDraft['w'],
    r: [...r.r] as TechDraft['r'],
  }))

/** Whole numbers only, as the server requires; null when a row is not valid. */
export function draftToTech(rows: TechDraft[]): TechRow[] | null {
  const out: TechRow[] = []
  for (const d of rows) {
    const nums = [d.l, d.g, ...d.w].map((s) => (s.trim() === '' ? NaN : Number(s)))
    if (!nums.every(Number.isInteger)) return null
    out.push({ l: nums[0], g: nums[1], w: [nums[2], nums[3], nums[4]], r: [...d.r] })
  }
  return out
}

export function TechTableEditor({ value, onChange, addLabel }: { value: TechDraft[]; onChange: (v: TechDraft[]) => void; addLabel: string }) {
  const { t } = useTranslation()
  const set = (i: number, p: Partial<TechDraft>) => onChange(value.map((x, j) => (j === i ? { ...x, ...p } : x)))
  const setTriple = (i: number, key: 'w' | 'r', idx: number, v: string) => {
    const next = value[i][key].slice() as [string, string, string]
    next[idx] = v
    set(i, { [key]: next } as Partial<TechDraft>)
  }
  return (
    <div className="m-list">
      {value.length > 0 && (
        <div className="m-tech">
          <div className="m-techhead">
            <span>{t('adminStore.shop.editor.techLength')}</span>
            <span>{t('adminStore.shop.editor.techGirth')}</span>
            <span>{t('adminStore.shop.editor.techWidth')}</span>
            <span />
            <span />
            <span>{t('adminStore.shop.editor.techRadius')}</span>
            <span />
            <span />
            <span />
          </div>
          {value.map((row, i) => (
            <div key={i} className="m-techrow">
              <input className="control" inputMode="numeric" value={row.l} onChange={(e) => set(i, { l: e.target.value })} aria-label={t('adminStore.shop.editor.techLength')} />
              <input className="control" inputMode="numeric" value={row.g} onChange={(e) => set(i, { g: e.target.value })} aria-label={t('adminStore.shop.editor.techGirth')} />
              {[0, 1, 2].map((k) => (
                <input key={`w${k}`} className="control" inputMode="numeric" value={row.w[k]} onChange={(e) => setTriple(i, 'w', k, e.target.value)} aria-label={t('adminStore.shop.editor.techWidth')} />
              ))}
              {[0, 1, 2].map((k) => (
                <input key={`r${k}`} className="control" value={row.r[k]} onChange={(e) => setTriple(i, 'r', k, e.target.value)} aria-label={t('adminStore.shop.editor.techRadius')} />
              ))}
              <RowTools i={i} n={value.length} onMove={(to) => onChange(move(value, i, to))} onRemove={() => onChange(value.filter((_, j) => j !== i))} />
            </div>
          ))}
        </div>
      )}
      {value.length < LIST_MAX && (
        <button type="button" className="btn btn--sm" onClick={() => onChange([...value, { l: '', g: '', w: ['', '', ''], r: ['', '', ''] }])}>
          {addLabel}
        </button>
      )}
    </div>
  )
}

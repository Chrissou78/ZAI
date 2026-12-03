import type { CSSProperties, KeyboardEvent, ReactNode } from 'react'

export type Column<T> = {
  key: string
  header: ReactNode
  /** Cell content; defaults to row[key]. */
  render?: (row: T) => ReactNode
  align?: 'left' | 'right' | 'center'
  width?: CSSProperties['width']
  nowrap?: boolean
}

type Common = {
  caption?: ReactNode
  /** The table scrolls inside this height so its header stays in view. */
  maxHeight?: CSSProperties['maxHeight']
  className?: string
}

type WithColumns<T> = Common & {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string | number
  onRowClick?: (row: T) => void
  selectedKey?: string | number | null
  /** Shown in a single row when `rows` is empty. */
  empty?: ReactNode
  children?: never
}

type WithChildren = Common & { columns?: undefined; children: ReactNode }

const cellClass = (c: { align?: string; nowrap?: boolean }) =>
  [c.align === 'right' && 'is-right', c.align === 'center' && 'is-center', c.nowrap && 'is-nowrap'].filter(Boolean).join(' ') || undefined

/**
 * Semantic data table with a sticky header. Either pass `columns` + `rows`, or
 * write <thead>/<tbody> yourself as children.
 */
export function Table<T>(props: WithColumns<T> | WithChildren) {
  const style = { maxHeight: props.maxHeight ?? 'calc(100vh - 220px)' }
  if (!props.columns) {
    return (
      <div className={`table-wrap ${props.className ?? ''}`} style={style}>
        <table className="table">
          {props.caption && <caption>{props.caption}</caption>}
          {props.children}
        </table>
      </div>
    )
  }

  const { columns, rows, rowKey, onRowClick, selectedKey, empty } = props
  const onKey = (e: KeyboardEvent<HTMLTableRowElement>, row: T) => {
    if (e.target !== e.currentTarget) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onRowClick?.(row)
    }
  }

  return (
    <div className={`table-wrap ${props.className ?? ''}`} style={style}>
      <table className="table">
        {props.caption && <caption>{props.caption}</caption>}
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className={cellClass(c)} style={c.width !== undefined ? { width: c.width } : undefined}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && empty !== undefined ? (
            <tr>
              <td className="table__empty" colSpan={columns.length}>
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row) => {
              const key = rowKey(row)
              const classes = [onRowClick && 'is-clickable', selectedKey === key && 'is-selected'].filter(Boolean).join(' ')
              return (
                <tr
                  key={key}
                  className={classes || undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={onRowClick ? (e) => onKey(e, row) : undefined}
                  tabIndex={onRowClick ? 0 : undefined}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={cellClass(c)}>
                      {c.render ? c.render(row) : ((row as Record<string, unknown>)[c.key] as ReactNode)}
                    </td>
                  ))}
                </tr>
              )
            })
          )}
        </tbody>
      </table>
    </div>
  )
}

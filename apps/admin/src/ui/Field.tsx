import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react'
import { AlertIcon } from './icons'

/*
 * A labelled form row. When the child is a single element (input, select,
 * textarea, or a component that forwards these props) it is wired to the
 * label, hint and error: id, aria-describedby and aria-invalid.
 */
export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: ReactNode
  hint?: ReactNode
  error?: ReactNode
  children: ReactNode
}) {
  const auto = useId()
  const only = isValidElement(children) ? (children as ReactElement<Record<string, unknown>>) : null
  const id = (only?.props.id as string | undefined) ?? `f${auto}`
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [only?.props['aria-describedby'], hintId, errorId].filter(Boolean).join(' ') || undefined

  const control = only
    ? cloneElement(only, {
        id,
        'aria-describedby': describedBy,
        'aria-invalid': error ? true : only.props['aria-invalid'],
      })
    : children

  return (
    <div className={`field${error ? ' field--invalid' : ''}`}>
      <label className="field__label" htmlFor={only ? id : undefined}>
        {label}
      </label>
      {control}
      {hint && (
        <p className="field__hint" id={hintId}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field__error" id={errorId}>
          <AlertIcon size={14} style={{ marginTop: 2 }} />
          <span>{error}</span>
        </p>
      )}
    </div>
  )
}

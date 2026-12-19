import { cloneElement, useId, type ReactElement, type ReactNode } from 'react'

type InputProps = { id?: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }

type Props = {
  label: ReactNode
  /** The input. Field gives it an id and links it to the hint and the error message. */
  children: ReactElement<InputProps>
  hint?: ReactNode
  error?: string | null
  className?: string
}

/** A label, an input, an optional hint and an error message, wired up for screen readers. */
export function Field({ label, children, hint, error, className }: Props) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined
  return (
    <div className={className ? `field ${className}` : 'field'}>
      <label htmlFor={id}>{label}</label>
      {cloneElement(children, { id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })}
      {hint && !error && (
        <p className="field-hint" id={hintId}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field-error" id={errorId}>
          {error}
        </p>
      )}
    </div>
  )
}

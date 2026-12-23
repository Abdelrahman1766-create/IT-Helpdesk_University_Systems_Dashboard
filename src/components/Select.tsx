import { useId, type SelectHTMLAttributes } from 'react'
import type { SelectOption } from '../utils/labels'

interface SelectProps<T extends string> extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'value'> {
  label?: string
  error?: string
  options: ReadonlyArray<SelectOption<T>>
  value?: T
  onValueChange?: (value: T) => void
}

export const Select = <T extends string>({ label, error, options, className = '', id, onValueChange, onChange, ...props }: SelectProps<T>) => {
  const generatedId = useId()
  const selectId = id ?? generatedId
  const errorId = `${selectId}-error`

  return (
    <div className={`field ${className}`.trim()}>
      {label && <label className="field-label" htmlFor={selectId}>{label}</label>}
      <select
        id={selectId}
        className={error ? 'field-control field-control-error' : 'field-control'}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        {...props}
        onChange={(event) => {
          const option = options.find((item) => item.value === event.target.value)
          if (option) onValueChange?.(option.value)
          onChange?.(event)
        }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error && (
        <span className="field-error" id={errorId}>
          {error}
        </span>
      )}
    </div>
  )
}

import { useId, type SelectHTMLAttributes } from 'react'
import type { SelectOption } from '../utils/labels'

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  error?: string
  options: ReadonlyArray<SelectOption>
}

export const Select = ({ label, error, options, className = '', id, ...props }: SelectProps) => {
  const generatedId = useId()
  const selectId = id ?? generatedId
  const errorId = `${selectId}-error`

  return (
    <label className={`field ${className}`.trim()} htmlFor={selectId}>
      {label && <span className="field-label">{label}</span>}
      <select
        id={selectId}
        className={error ? 'field-control field-control-error' : 'field-control'}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        {...props}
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
    </label>
  )
}

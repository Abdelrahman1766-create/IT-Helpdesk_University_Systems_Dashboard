import type { ButtonHTMLAttributes, ReactNode } from 'react'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md'
  icon?: ReactNode
}

export const Button = ({
  children,
  className = '',
  variant = 'primary',
  size = 'md',
  icon,
  type = 'button',
  ...props
}: ButtonProps) => (
  <button type={type} className={`button button-${variant} button-${size} ${className}`.trim()} aria-label={typeof props.title === 'string' && !children ? props.title : undefined} {...props}>
    {icon}
    {children && <span>{children}</span>}
  </button>
)

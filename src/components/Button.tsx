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
  ...props
}: ButtonProps) => (
  <button className={`button button-${variant} button-${size} ${className}`.trim()} {...props}>
    {icon}
    {children && <span>{children}</span>}
  </button>
)

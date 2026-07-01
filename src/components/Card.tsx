import { motion } from 'framer-motion'
import type { CSSProperties, ReactNode } from 'react'

interface CardProps {
  children: ReactNode
  className?: string
  style?: CSSProperties
  animated?: boolean
}

export const Card = ({ children, className = '', animated = false, ...props }: CardProps) => {
  if (animated) {
    return (
      <motion.div
        className={`card ${className}`}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        {...props}
      >
        {children}
      </motion.div>
    )
  }

  return (
    <div className={`card ${className}`} {...props}>
      {children}
    </div>
  )
}

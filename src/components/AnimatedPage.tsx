import { motion } from 'framer-motion'
import type { ReactNode } from 'react'

export const AnimatedPage = ({ children }: { children: ReactNode }) => (
  <motion.main
    className="page"
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -8 }}
    transition={{ duration: 0.25, ease: 'easeOut' }}
  >
    {children}
  </motion.main>
)

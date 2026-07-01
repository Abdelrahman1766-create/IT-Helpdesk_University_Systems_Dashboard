import type { ReactNode } from 'react'
import { useTheme } from '../hooks/useTheme'
import { ThemeContext } from './themeContext'

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const theme = useTheme()

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
}

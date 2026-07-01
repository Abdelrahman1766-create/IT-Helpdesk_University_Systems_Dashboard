import { useEffect, useState } from 'react'
import { getStoredTheme, saveStoredTheme, type AppTheme } from '../utils/storage'

export const useTheme = () => {
  const [theme, setTheme] = useState<AppTheme>(() => getStoredTheme())

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    saveStoredTheme(theme)
  }, [theme])

  const toggleTheme = () => {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
  }

  return { theme, setTheme, toggleTheme }
}

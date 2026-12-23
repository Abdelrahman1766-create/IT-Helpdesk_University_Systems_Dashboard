import { useEffect, useState } from 'react'
import { getStoredTheme, saveStoredTheme, type AppTheme } from '../utils/storage'

export const useTheme = () => {
  const [theme, setTheme] = useState<AppTheme>(() => getStoredTheme())
  const [storageError, setStorageError] = useState(false)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    setStorageError(!saveStoredTheme(theme))
  }, [theme])

  const toggleTheme = () => {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
  }

  return { theme, setTheme, toggleTheme, storageError }
}

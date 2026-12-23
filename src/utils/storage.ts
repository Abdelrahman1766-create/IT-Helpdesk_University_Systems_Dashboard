const THEME_KEY = 'it-helpdesk:theme'

export type AppTheme = 'light' | 'dark'

export const getStoredTheme = (): AppTheme => {
  try { return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light' }
  catch { return 'light' }
}

export const saveStoredTheme = (theme: AppTheme): boolean => {
  try { localStorage.setItem(THEME_KEY, theme); return true }
  catch { return false }
}

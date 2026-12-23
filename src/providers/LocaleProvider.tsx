import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { i18n } from '../i18n/engine'
import { detectLocale, LANGUAGE_KEY, persistLocale } from '../i18n/preferences'
import type { SupportedLocale } from '../types/locale'
import { LocaleContext } from './localeContext'

export const LocaleProvider = ({ children }: { children: ReactNode }) => {
  const [preferenceError, setPreferenceError] = useState(false)
  const changeLocale = useCallback((locale: SupportedLocale) => {
    setPreferenceError(!persistLocale(locale))
    void i18n.changeLanguage(locale)
  }, [])
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === LANGUAGE_KEY || event.key === null) void i18n.changeLanguage(detectLocale())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  const value = useMemo(() => ({ preferenceError, changeLocale }), [preferenceError, changeLocale])
  return <I18nextProvider i18n={i18n}><LocaleContext.Provider value={value}>{children}</LocaleContext.Provider></I18nextProvider>
}

import { createContext } from 'react'
import type { SupportedLocale } from '../types/locale'

export const LocaleContext = createContext<{
  preferenceError: boolean
  changeLocale: (locale: SupportedLocale) => void
} | null>(null)

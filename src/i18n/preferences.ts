import { supportedLocales, type SupportedLocale } from '../types/locale'

export const LANGUAGE_KEY = 'it-helpdesk:language'
export const FALLBACK_LOCALE: SupportedLocale = 'en'
export const languageNames: Record<SupportedLocale, string> = {
  en: 'English', ar: 'العربية', ru: 'Русский', fr: 'Français',
}

export const normalizeLocale = (value: unknown): SupportedLocale | undefined => {
  if (typeof value !== 'string') return undefined
  const primary = value.trim().toLowerCase().split(/[-_]/)[0]
  return supportedLocales.find((locale) => locale === primary)
}

export const resolveLocale = (saved: unknown, browserLanguages: readonly string[]): SupportedLocale =>
  normalizeLocale(saved) ?? browserLanguages.map(normalizeLocale).find((locale) => locale !== undefined) ?? FALLBACK_LOCALE

export const detectLocale = (): SupportedLocale => {
  let saved: string | null = null
  try { saved = window.localStorage.getItem(LANGUAGE_KEY) } catch { /* A denied preference must not prevent startup. */ }
  const browserLanguages = typeof navigator === 'undefined' ? [] : navigator.languages?.length ? navigator.languages : [navigator.language]
  return resolveLocale(saved, browserLanguages)
}

export const persistLocale = (locale: SupportedLocale): boolean => {
  try { window.localStorage.setItem(LANGUAGE_KEY, locale); return true }
  catch { return false }
}

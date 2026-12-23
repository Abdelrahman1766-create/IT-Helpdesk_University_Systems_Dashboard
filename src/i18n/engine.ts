import { createInstance } from 'i18next'
import { messages } from './catalogs'
import { detectLocale, FALLBACK_LOCALE, normalizeLocale } from './preferences'
import { directionForLocale, supportedLocales } from '../types/locale'

export const i18n = createInstance()
void i18n.init({
  resources: Object.fromEntries(supportedLocales.map((locale) => [locale, { translation: messages[locale] }])),
  lng: detectLocale(), fallbackLng: FALLBACK_LOCALE, supportedLngs: [...supportedLocales],
  keySeparator: false, initAsync: false, interpolation: { escapeValue: false },
})

const updateDocument = () => {
  if (typeof document === 'undefined') return
  const locale = normalizeLocale(i18n.resolvedLanguage) ?? FALLBACK_LOCALE
  document.documentElement.lang = locale
  document.documentElement.dir = directionForLocale(locale)
  document.title = messages[locale]['app.title']
}
i18n.on('languageChanged', updateDocument)
updateDocument()

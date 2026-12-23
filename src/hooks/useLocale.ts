import { useContext, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { LocaleContext } from '../providers/localeContext'
import { FALLBACK_LOCALE, normalizeLocale } from '../i18n/preferences'
import { formatLocalizedDate, formatLocalizedNumber } from '../i18n/formatting'
import type { Translate } from '../i18n/catalogs'

export const useLocale = () => {
  const context = useContext(LocaleContext)
  const { i18n } = useTranslation()
  if (!context) throw new Error('useLocale requires LocaleProvider')
  const locale = normalizeLocale(i18n.resolvedLanguage) ?? FALLBACK_LOCALE
  const formatting = useMemo(() => {
    const fixed = i18n.getFixedT(locale)
    const t: Translate = (key, values) => String(fixed(key, values ?? {}))
    return { t, date: (value: string) => formatLocalizedDate(value, locale), number: (value: number) => formatLocalizedNumber(value, locale) }
  }, [i18n, locale])
  return { ...context, ...formatting, locale }
}

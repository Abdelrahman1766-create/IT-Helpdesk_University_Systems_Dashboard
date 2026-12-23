import { Languages } from 'lucide-react'
import { useLocale } from '../hooks/useLocale'
import { languageNames, normalizeLocale } from '../i18n/preferences'
import { supportedLocales } from '../types/locale'

export const LanguageSelector = () => {
  const { locale, changeLocale, t } = useLocale()
  return <label className="language-select" title={t('language.select')}>
    <Languages size={18} aria-hidden="true" />
    <span className="sr-only">{t('language.select')}</span>
    <select value={locale} aria-label={t('language.select')} data-testid="language-selector" onChange={(event) => {
      const selected = normalizeLocale(event.target.value)
      if (selected) changeLocale(selected)
    }}>
      {supportedLocales.map((language) => <option key={language} value={language} lang={language}>{languageNames[language]}</option>)}
    </select>
  </label>
}

export const LanguageNotice = () => {
  const { preferenceError, t } = useLocale()
  return preferenceError ? <p className="language-notice" role="alert">{t('language.saveFailed')}</p> : null
}

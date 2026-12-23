import type { SupportedLocale } from '../types/locale'

export const DISPLAY_TIME_ZONE = 'UTC'
const intlLocales: Record<SupportedLocale, string> = { en: 'en-GB', ar: 'ar-EG', ru: 'ru-RU', fr: 'fr-FR' }

export const formatLocalizedNumber = (value: number, locale: SupportedLocale) =>
  new Intl.NumberFormat(intlLocales[locale]).format(value)

export const formatLocalizedDate = (value: string, locale: SupportedLocale): string =>
  new Intl.DateTimeFormat(intlLocales[locale], {
    timeZone: DISPLAY_TIME_ZONE, calendar: 'gregory', hourCycle: 'h23',
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
  }).format(new Date(value))

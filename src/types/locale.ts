export const supportedLocales = ['en', 'ar', 'ru', 'fr'] as const
export type SupportedLocale = typeof supportedLocales[number]
export const directionForLocale = (locale: SupportedLocale): 'ltr' | 'rtl' => locale === 'ar' ? 'rtl' : 'ltr'

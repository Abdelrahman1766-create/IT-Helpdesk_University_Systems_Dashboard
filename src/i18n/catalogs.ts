import { en, type MessageKey } from './catalogs/en'
import { ar } from './catalogs/ar'
import { ru } from './catalogs/ru'
import { fr } from './catalogs/fr'

export const messages = { en, ar, ru, fr }
export const isMessageKey = (key: string): key is MessageKey => Object.hasOwn(en, key)
export type { MessageKey, Messages, Translate } from './catalogs/en'

import { createAiInput } from './aiContract'
import { createTicketExchange } from './exportData'
import { workspaceCategoryOptions } from '../utils/labels'
import type { Translate } from '../i18n/catalogs'
import type { SupportedLocale } from '../types/locale'
import type { Ticket } from '../types/ticket'
import type { HelpdeskData } from '../types/workspace'

export const createSingleTicketAiInput = (data: HelpdeskData, ticket: Ticket, locale: SupportedLocale, t: Translate) => {
  const exchange = createTicketExchange(data, [ticket], { excludePersonal: true, includeNotes: false })
  if (data.workspace) {
    const categories = new Map(exchange.categories.map((item) => [item.id, item]))
    for (const option of workspaceCategoryOptions(data.workspace, [ticket], t)) {
      categories.set(option.value, { id: option.value, label: option.label })
    }
    exchange.categories = [...categories.values()]
  }
  return createAiInput(exchange, locale)
}

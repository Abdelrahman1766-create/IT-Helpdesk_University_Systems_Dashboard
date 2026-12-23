import { createTicket } from '../domain/tickets'
import { getTemplate } from '../domain/workspace'
import { isMessageKey, messages } from '../i18n/catalogs'
import type { Ticket, TicketFormValues } from '../types/ticket'
import type { WorkspaceTemplateId } from '../types/workspace'
import type { SupportedLocale } from '../types/locale'

export const createDemoTickets = (templateId: WorkspaceTemplateId, existing: readonly Ticket[] = [], locale: SupportedLocale = 'ru'): Ticket[] => {
  const template = getTemplate(templateId)
  const copy = messages[locale]
  const result: Ticket[] = []
  for (let index = 0; index < 2; index += 1) {
    const category = template.categoryIds[index]
    const departmentId = template.departmentIds[index]
    if (!category || !departmentId) throw new Error('invalid_template')
    const departmentKey = `department.${departmentId}`
    const values: TicketFormValues = {
      requesterName: copy[index === 0 ? 'demo.nameFirst' : 'demo.nameSecond'],
      department: isMessageKey(departmentKey) ? copy[departmentKey] : departmentId,
      title: copy[`demo.${templateId}.${index === 0 ? 'firstTitle' : 'secondTitle'}`],
      description: copy[`demo.${templateId}.${index === 0 ? 'firstDescription' : 'secondDescription'}`],
      category, priority: index === 0 ? 'medium' : 'high', status: index === 0 ? 'open' : 'in-progress',
    }
    result.push(createTicket(values, [...existing, ...result], template.categoryIds, 'demo'))
  }
  return result
}

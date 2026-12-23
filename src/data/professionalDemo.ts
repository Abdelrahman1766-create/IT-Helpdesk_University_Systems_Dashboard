import type { Ticket } from '../types/ticket'
import type { SupportedLocale } from '../types/locale'
import type { WorkspaceTemplateId } from '../types/workspace'
import { createTicket, newId, uniqueId, type IdFactory } from '../domain/tickets'
import { getTemplate } from '../domain/workspace'
import { messages, isMessageKey } from '../i18n/catalogs'
import type { DemoPack } from './demo/types'

const loaders: Record<SupportedLocale, () => Promise<{ default: DemoPack }>> = {
  en: () => import('./demo/en'), ar: () => import('./demo/ar'), ru: () => import('./demo/ru'), fr: () => import('./demo/fr'),
}
const names: Record<SupportedLocale, readonly string[]> = {
  en: ['Alex Morgan', 'Taylor Lane', 'Jordan Ellis', 'Casey Reed', 'Robin Lee', 'Sam Rowan'],
  ar: ['ليان سامي', 'عمر خالد', 'نور أمين', 'مريم ياسر', 'آدم عادل', 'سارة فؤاد'],
  ru: ['Анна Миронова', 'Илья Орлов', 'Мария Белова', 'Денис Волков', 'Ольга Соколова', 'Роман Крылов'],
  fr: ['Camille Martin', 'Alex Dupont', 'Lou Bernard', 'Noa Lefèvre', 'Charlie Moreau', 'Sacha Petit'],
}
const notes: Record<SupportedLocale, readonly [string, string, string]> = {
  en: ['Initial symptoms confirmed. Diagnostic evidence retained with the request.', 'A similar report is under review; compare context before treating it as a duplicate.', 'The agreed corrective action was checked with the requester. Service is available again.'],
  ar: ['تم تأكيد الأعراض الأولية والاحتفاظ بأدلة التشخيص مع الطلب.', 'تجري مراجعة بلاغ مشابه؛ يجب مقارنة السياق قبل اعتباره مكررًا.', 'تم التحقق من الإجراء التصحيحي المتفق عليه مع مقدم الطلب، وأصبحت الخدمة متاحة مجددًا.'],
  ru: ['Исходные симптомы подтверждены. Диагностические сведения сохранены вместе с обращением.', 'Проверяется похожее обращение. Сравните обстоятельства, прежде чем считать его дубликатом.', 'Согласованное исправление проверено с заявителем. Услуга снова доступна.'],
  fr: ['Les symptômes initiaux sont confirmés. Les éléments de diagnostic sont conservés avec la demande.', 'Un signalement similaire est à l’étude ; comparez le contexte avant de conclure à un doublon.', 'La correction convenue a été vérifiée avec le demandeur. Le service est de nouveau disponible.'],
}
const departmentIndexes: Record<WorkspaceTemplateId, readonly number[]> = {
  'general-business': [0, 1, 2, 3, 4], university: [1, 2, 4, 4, 0], 'it-services': [1, 0, 1, 2, 1],
  'e-commerce': [0, 3, 4, 2, 4], telecommunications: [0, 0, 2, 1, 3], 'customer-support': [0, 1, 0, 2, 3],
}
export const createProfessionalDemo = async (templateId: WorkspaceTemplateId, locale: SupportedLocale, existing: readonly Ticket[] = [], options: { now?: Date; idFactory?: IdFactory } = {}): Promise<Ticket[]> => {
  const pack = (await loaders[locale]()).default[templateId]
  const template = getTemplate(templateId)
  const factory = options.idFactory ?? newId
  const now = (options.now ?? new Date()).getTime()
  const tickets: Ticket[] = []
  for (const [index, scenario] of pack.entries()) {
    const categoryIndex = index % template.categoryIds.length
    const category = template.categoryIds[categoryIndex] ?? 'other'
    const departmentId = template.departmentIds[departmentIndexes[templateId][categoryIndex] ?? 0] ?? 'it'
    const departmentKey = `department.${departmentId}`
    const status = (['open', 'in-progress', 'resolved'] as const)[(index * 7 + Math.floor(index / 5)) % 3] ?? 'open'
    const created = now - (1 + (index * 37) % 720) * 3600000
    const updated = Math.min(now, created + (status === 'resolved' ? 3 + index % 48 : 1) * 3600000)
    const ticket = createTicket({
      requesterName: names[locale][index % names[locale].length] ?? names[locale][0] ?? 'Demo',
      department: isMessageKey(departmentKey) ? messages[locale][departmentKey] : departmentId, departmentId,
      title: scenario[0], description: scenario[1], category, status,
      priority: (['low', 'medium', 'high'] as const)[(index + Math.floor(index / 4)) % 3] ?? 'medium',
    }, [...existing, ...tickets], template.categoryIds, 'demo', factory, new Date(created).toISOString())
    ticket.updatedAt = new Date(updated).toISOString()
    if (index % 4 !== 0) {
      const used = new Set([...existing, ...tickets, ticket].flatMap((item) => [item.id, ...item.notes.map((note) => note.id)]))
      const id = uniqueId(used, factory); used.add(id)
      ticket.notes.push({ id, author: 'operator', text: notes[locale][0], createdAt: new Date(created + 5 * 60000).toISOString() })
      if (status === 'resolved' || index >= 10) ticket.notes.push({ id: uniqueId(used, factory), author: 'operator', text: status === 'resolved' ? notes[locale][2] : `${notes[locale][1]} ${tickets[index - 10]?.reference ?? tickets[0]?.reference ?? ''}`, createdAt: new Date(updated).toISOString() })
    }
    tickets.push(ticket)
  }
  return tickets
}

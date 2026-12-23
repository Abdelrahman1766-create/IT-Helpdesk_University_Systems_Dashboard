import type { ExchangeTicket, ExportOptions, TicketExchange } from '../types/dataExchange'
import type { SupportedLocale } from '../types/locale'
import type { TicketPriority } from '../types/ticket'
import { supportedLocales } from '../types/locale'
import { DATA_LIMITS, DataError, isIsoDate, isNeutralId, isRecord } from './dataLimits'
import { isTicketPriority, isTicketStatus, uuidKey, uuidPattern } from './tickets'
import { isTemplateId } from './workspace'

export interface AiInput {
  kind: 'helpdesk-ai-input'
  schemaVersion: 1
  exportedAt: string
  dataset: TicketExchange['dataset']
  workspace: TicketExchange['workspace']
  preferredOutputLanguage: SupportedLocale
  privacy: ExportOptions
  categories: TicketExchange['categories']
  departments: TicketExchange['departments']
  tickets: ExchangeTicket[]
}
export interface AiRecommendation {
  ticketId: string
  suggestedPriority?: TicketPriority
  suggestedCategory?: string
  suggestedDepartment?: string
  suggestedResponse?: string
  summary: string
  possibleDuplicateTicketIds: string[]
  confidence: number
  explanation: string
  humanReviewRequired: true
}
export interface AiResults { kind: 'helpdesk-ai-results'; schemaVersion: 1; generatedAt: string; results: AiRecommendation[] }

export const createAiInput = (exchange: TicketExchange, preferredOutputLanguage: SupportedLocale): AiInput => {
  const input: AiInput = {
    kind: 'helpdesk-ai-input', schemaVersion: 1, exportedAt: exchange.exportedAt, dataset: exchange.dataset,
    workspace: exchange.workspace, preferredOutputLanguage, privacy: exchange.options,
    categories: exchange.categories, departments: exchange.departments, tickets: exchange.tickets,
  }
  if (input.tickets.length > DATA_LIMITS.importRecords) throw new DataError('limit')
  if (!isAiInput(input)) throw new DataError('malformed')
  return input
}

const bounded = (value: unknown, max: number): value is string => typeof value === 'string' && value.trim().length > 0 && value.length <= max
const onlyKeys = (value: Record<string, unknown>, keys: readonly string[]) => Object.keys(value).every((key) => keys.includes(key))
const validDefinitions = (value: unknown): value is Array<{ id: string }> => Array.isArray(value) && value.length <= 200 &&
  value.every((item: unknown) => isRecord(item) && onlyKeys(item, ['id', 'label', 'color', 'archived']) && isNeutralId(item.id) &&
    (item.label === undefined || bounded(item.label, 120)) && (item.archived === undefined || typeof item.archived === 'boolean') &&
    (item.color === undefined || ['blue', 'green', 'amber', 'red', 'violet', 'neutral'].includes(String(item.color)))) &&
  new Set(value.map((item: { id: string }) => item.id)).size === value.length
export const isAiInput = (value: unknown): value is AiInput => {
  if (!isRecord(value) || value.kind !== 'helpdesk-ai-input' || value.schemaVersion !== 1 || !isIsoDate(value.exportedAt) ||
    !onlyKeys(value, ['kind', 'schemaVersion', 'exportedAt', 'dataset', 'workspace', 'preferredOutputLanguage', 'privacy', 'categories', 'departments', 'tickets']) ||
    !supportedLocales.some((locale) => locale === value.preferredOutputLanguage) || !['live', 'demo'].includes(String(value.dataset)) ||
    !isRecord(value.workspace) || !isTemplateId(value.workspace.templateId) || !isRecord(value.privacy) ||
    typeof value.privacy.includeNotes !== 'boolean' || typeof value.privacy.excludePersonal !== 'boolean' ||
    !Array.isArray(value.tickets) || value.tickets.length > DATA_LIMITS.importRecords || !validDefinitions(value.categories) || !validDefinitions(value.departments) ||
    !onlyKeys(value.workspace, ['templateId', 'organizationName', 'workspaceName']) || !onlyKeys(value.privacy, ['includeNotes', 'excludePersonal'])) return false
  if (['organizationName', 'workspaceName'].some((key) => value.workspace && isRecord(value.workspace) && value.workspace[key] !== undefined && (typeof value.workspace[key] !== 'string' || String(value.workspace[key]).length > 100))) return false
  const excludePersonal = value.privacy.excludePersonal
  const includeNotes = value.privacy.includeNotes
  if (excludePersonal && (value.workspace.organizationName !== undefined || value.workspace.workspaceName !== undefined)) return false
  const categoryIds = new Set(value.categories.map((item) => item.id))
  const departmentIds = new Set(value.departments.map((item) => item.id))
  const ids = new Set<string>()
  return value.tickets.every((ticket: unknown) => {
    if (!isRecord(ticket) || typeof ticket.id !== 'string' || !uuidPattern.test(ticket.id) || ids.has(uuidKey(ticket.id)) ||
      !onlyKeys(ticket, ['id', 'reference', 'origin', 'requesterName', 'department', 'departmentId', 'title', 'description', 'category', 'priority', 'status', 'createdAt', 'updatedAt', 'archivedAt', 'notes']) ||
      !['user', 'demo', 'legacy'].includes(String(ticket.origin)) || (value.dataset === 'demo' ? ticket.origin !== 'demo' : ticket.origin === 'demo') ||
      (excludePersonal && ticket.requesterName !== undefined) || (ticket.requesterName !== undefined && (typeof ticket.requesterName !== 'string' || ticket.requesterName.length > DATA_LIMITS.shortText)) ||
      !bounded(ticket.reference, DATA_LIMITS.shortText) || !bounded(ticket.title, DATA_LIMITS.title) || !bounded(ticket.description, DATA_LIMITS.description) ||
      !isTicketStatus(ticket.status) || !isTicketPriority(ticket.priority) || !isNeutralId(ticket.category) || !categoryIds.has(ticket.category) || typeof ticket.department !== 'string' || ticket.department.length > DATA_LIMITS.shortText ||
      (ticket.departmentId !== undefined && (!isNeutralId(ticket.departmentId) || !departmentIds.has(ticket.departmentId))) ||
      !isIsoDate(ticket.createdAt) || !isIsoDate(ticket.updatedAt) || (ticket.archivedAt !== undefined && !isIsoDate(ticket.archivedAt))) return false
    ids.add(uuidKey(ticket.id))
    if (!includeNotes && ticket.notes !== undefined) return false
    if (ticket.notes !== undefined && (!Array.isArray(ticket.notes) || ticket.notes.length > DATA_LIMITS.notesPerTicket || !ticket.notes.every((note: unknown) => {
      if (!isRecord(note) || !onlyKeys(note, ['id', 'author', 'text', 'createdAt']) || typeof note.id !== 'string' || !uuidPattern.test(note.id) || ids.has(uuidKey(note.id)) ||
        !bounded(note.text, DATA_LIMITS.note) || !isIsoDate(note.createdAt) || (excludePersonal && note.author !== undefined) || (note.author !== undefined && !bounded(note.author, DATA_LIMITS.shortText))) return false
      ids.add(uuidKey(note.id))
      return true
    }))) return false
    return true
  })
}

export const isAiResults = (value: unknown, allowedTicketIds?: ReadonlySet<string>, categories?: ReadonlySet<string>, departments?: ReadonlySet<string>): value is AiResults => {
  if (!isRecord(value) || value.kind !== 'helpdesk-ai-results' || value.schemaVersion !== 1 || !isIsoDate(value.generatedAt) || !Array.isArray(value.results) || value.results.length > DATA_LIMITS.importRecords) return false
  if (!onlyKeys(value, ['kind', 'schemaVersion', 'generatedAt', 'results'])) return false
  const seen = new Set<string>()
  return value.results.every((result: unknown) => {
    if (!isRecord(result) || typeof result.ticketId !== 'string' || !uuidPattern.test(result.ticketId) || seen.has(uuidKey(result.ticketId)) ||
      !onlyKeys(result, ['ticketId', 'suggestedPriority', 'suggestedCategory', 'suggestedDepartment', 'suggestedResponse', 'summary', 'possibleDuplicateTicketIds', 'confidence', 'explanation', 'humanReviewRequired']) ||
      (allowedTicketIds && !allowedTicketIds.has(result.ticketId)) || result.humanReviewRequired !== true ||
      !bounded(result.summary, 1000) || !bounded(result.explanation, 5000) || typeof result.confidence !== 'number' || !Number.isFinite(result.confidence) || result.confidence < 0 || result.confidence > 1 ||
      !Array.isArray(result.possibleDuplicateTicketIds) || result.possibleDuplicateTicketIds.length > 50 ||
      !result.possibleDuplicateTicketIds.every((id: unknown) => typeof id === 'string' && uuidPattern.test(id) && uuidKey(id) !== uuidKey(String(result.ticketId)) && (!allowedTicketIds || allowedTicketIds.has(id))) ||
      new Set(result.possibleDuplicateTicketIds.map(uuidKey)).size !== result.possibleDuplicateTicketIds.length ||
      (result.suggestedPriority !== undefined && !isTicketPriority(result.suggestedPriority)) ||
      (result.suggestedCategory !== undefined && (!isNeutralId(result.suggestedCategory) || (categories && !categories.has(result.suggestedCategory)))) ||
      (result.suggestedDepartment !== undefined && (!isNeutralId(result.suggestedDepartment) || (departments && !departments.has(result.suggestedDepartment)))) ||
      (result.suggestedResponse !== undefined && !bounded(result.suggestedResponse, 10000))) return false
    seen.add(uuidKey(result.ticketId))
    return true
  })
}

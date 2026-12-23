import type { DuplicateStrategy, ImportDocument, ImportIssue, ImportReview, ImportRow } from '../types/dataExchange'
import type { Ticket, TicketNote } from '../types/ticket'
import type { CustomOption, HelpdeskData } from '../types/workspace'
import { DATA_LIMITS, DataError, isIsoDate, isNeutralId, isRecord } from './dataLimits'
import { builtInIds } from './catalogManagement'
import { isTicketPriority, isTicketStatus, uniqueId, uuidPattern, uuidKey } from './tickets'

export interface DefinitionMappings {
  categories: Record<string, string>
  departments: Record<string, string>
  newCategories: CustomOption[]
  newDepartments: CustomOption[]
}
export const emptyMappings = (): DefinitionMappings => ({ categories: {}, departments: {}, newCategories: [], newDepartments: [] })
export const importIssuesFor = (row: ImportRow, strategy: DuplicateStrategy) => strategy === 'clone' ? row.issues.filter((issue) => issue.code !== 'note_conflict' && issue.code !== 'duplicate_id') : row.issues

export const unknownDefinitions = (document: ImportDocument, data: HelpdeskData, kind: 'categories' | 'departments') => {
  const known = new Set([...builtInIds(kind), ...(kind === 'categories' ? data.workspace?.customCategories ?? [] : data.workspace?.customDepartments ?? []).map((item) => item.id)])
  return [...new Set(document.records.flatMap((record) => {
    if (!isRecord(record)) return []
    const id = record[kind === 'categories' ? 'category' : 'departmentId']
    return typeof id === 'string' && id && !known.has(id) ? [id] : []
  }))]
}

export const prepareImport = (document: ImportDocument, data: HelpdeskData, mappings = emptyMappings(), now = new Date().toISOString()): ImportReview => {
  if (!data.workspace) throw new DataError('required')
  if (!document.records.length) throw new DataError('no_records')
  if (document.records.length > DATA_LIMITS.importRecords) throw new DataError('limit')
  const categories = [...data.workspace.customCategories, ...mappings.newCategories]
  const departments = [...data.workspace.customDepartments, ...mappings.newDepartments]
  const knownCategories = new Set([...builtInIds('categories'), ...categories.filter((item) => !item.archived).map((item) => item.id)])
  const knownDepartments = new Set([...builtInIds('departments'), ...departments.filter((item) => !item.archived).map((item) => item.id)])
  const existing = data.dataMode === 'live' ? data.tickets : data.demoTickets
  const allExisting = [...data.tickets, ...data.demoTickets]
  const identityOwners = new Map<string, Ticket[]>()
  const ticketCounts = new Map<string, number>()
  for (const ticket of allExisting) {
    ticketCounts.set(uuidKey(ticket.id), (ticketCounts.get(uuidKey(ticket.id)) ?? 0) + 1)
    for (const id of [ticket.id, ...ticket.notes.map((note) => note.id)]) identityOwners.set(uuidKey(id), [...identityOwners.get(uuidKey(id)) ?? [], ticket])
  }
  const existingIds = new Set(existing.map((ticket) => uuidKey(ticket.id)))
  const otherIds = new Set((data.dataMode === 'live' ? data.demoTickets : data.tickets).flatMap((ticket) => [ticket.id, ...ticket.notes.map((note) => note.id)]).map(uuidKey))
  const used = new Set([...data.tickets, ...data.demoTickets].flatMap((ticket) => [ticket.id, ...ticket.notes.map((note) => note.id)]).map(uuidKey))
  const rows: ImportRow[] = document.records.map((input, index) => {
    const row = index + 1
    const issues: ImportIssue[] = []
    const issue = (field: string, code: ImportIssue['code']) => { issues.push({ row, field, code }) }
    if (!isRecord(input)) return { row, issues: [{ row, field: 'record', code: 'malformed' }], existing: false }
    const text = (field: string, max: number, optional = false): string => {
      const value = input[field]
      if (optional && (value === undefined || value === '')) return ''
      if (typeof value !== 'string' || (!optional && !value.trim())) { issue(field, 'required'); return '' }
      if (value.length > max) issue(field, 'limit')
      return value
    }
    const rawId = input.id
    if (document.format === 'json') {
      for (const field of ['id', 'reference', 'origin', 'createdAt', 'updatedAt'] as const) if (input[field] === undefined || input[field] === '') issue(field, 'required')
      if (document.notesIncluded && input.notes === undefined) issue('notes', 'required')
    }
    if (input.origin !== undefined && !['user', 'demo', 'legacy'].includes(String(input.origin))) issue('origin', 'malformed')
    if (input.origin !== undefined && document.dataset && (document.dataset === 'demo' ? input.origin !== 'demo' : input.origin === 'demo')) issue('origin', 'dataset_mismatch')
    const id = typeof rawId === 'string' && rawId ? rawId : uniqueId(used)
    if (rawId !== undefined && rawId !== '' && typeof rawId !== 'string') issue('id', 'invalid_id')
    if (!uuidPattern.test(id)) issue('id', 'invalid_id')
    if ((ticketCounts.get(uuidKey(id)) ?? 0) > 1) issue('id', 'duplicate_id')
    if (used.has(uuidKey(id)) && !existingIds.has(uuidKey(id)) && !otherIds.has(uuidKey(id))) issue('id', 'duplicate_id')
    used.add(uuidKey(id))
    const reference = text('reference', DATA_LIMITS.shortText, true) || `TCK-${id.replaceAll('-', '').slice(0, 8).toUpperCase()}`
    const categoryInput = text('category', 64)
    const category = Object.hasOwn(mappings.categories, categoryInput) ? mappings.categories[categoryInput] ?? categoryInput : categoryInput
    if (!isNeutralId(category) || !knownCategories.has(category)) issue('category', 'unknown_category')
    const departmentInput = text('departmentId', 64, true)
    const departmentId = Object.hasOwn(mappings.departments, departmentInput) ? mappings.departments[departmentInput] ?? departmentInput : departmentInput
    if (departmentId && (!isNeutralId(departmentId) || !knownDepartments.has(departmentId))) issue('departmentId', 'unknown_department')
    const priority = input.priority
    const status = input.status
    if (!isTicketPriority(priority)) issue('priority', 'invalid_priority')
    if (!isTicketStatus(status)) issue('status', 'invalid_status')
    const createdAt = input.createdAt === undefined || input.createdAt === '' ? now : input.createdAt
    const updatedAt = input.updatedAt === undefined || input.updatedAt === '' ? createdAt : input.updatedAt
    if (!isIsoDate(createdAt)) issue('createdAt', 'invalid_date')
    if (!isIsoDate(updatedAt) || (typeof createdAt === 'string' && typeof updatedAt === 'string' && Date.parse(updatedAt) < Date.parse(createdAt))) issue('updatedAt', 'invalid_date')
    if (input.archivedAt !== undefined && input.archivedAt !== '' && !isIsoDate(input.archivedAt)) issue('archivedAt', 'invalid_date')
    const notes: TicketNote[] = []
    let rawNotes: unknown = input.notes ?? []
    if (typeof rawNotes === 'string') {
      try { rawNotes = rawNotes ? JSON.parse(rawNotes) as unknown : [] } catch { issue('notes', 'malformed'); rawNotes = [] }
    }
    if (!Array.isArray(rawNotes) || rawNotes.length > DATA_LIMITS.notesPerTicket) issue('notes', 'limit')
    else for (const note of rawNotes as unknown[]) {
      if (!isRecord(note) || typeof note.id !== 'string' || !uuidPattern.test(note.id) ||
        Object.keys(note).some((key) => !['id', 'author', 'text', 'createdAt'].includes(key)) ||
        typeof note.text !== 'string' || !note.text.trim() || note.text.length > DATA_LIMITS.note ||
        typeof note.author !== 'string' || !note.author.trim() || note.author.length > DATA_LIMITS.shortText || !isIsoDate(note.createdAt)) { issue('notes', 'malformed'); continue }
      notes.push({ id: note.id, author: note.author, text: note.text, createdAt: note.createdAt })
    }
    const ticket: Ticket = {
      id, reference, origin: data.dataMode === 'demo' ? 'demo' : input.origin === 'legacy' ? 'legacy' : 'user',
      requesterName: text('requesterName', DATA_LIMITS.shortText), department: text('department', DATA_LIMITS.shortText),
      title: text('title', DATA_LIMITS.title), description: text('description', DATA_LIMITS.description),
      category, priority: isTicketPriority(priority) ? priority : 'medium', status: isTicketStatus(status) ? status : 'open',
      createdAt: typeof createdAt === 'string' ? createdAt : now, updatedAt: typeof updatedAt === 'string' ? updatedAt : now, notes,
      ...(departmentId ? { departmentId } : {}), ...(typeof input.archivedAt === 'string' && input.archivedAt ? { archivedAt: input.archivedAt } : {}),
    }
    return { row, ticket, issues, existing: existingIds.has(uuidKey(id)), otherDataset: otherIds.has(uuidKey(id)) }
  })
  const owners = new Map<string, number[]>()
  for (const row of rows) if (row.ticket) for (const id of [row.ticket.id, ...row.ticket.notes.map((note) => note.id)]) owners.set(uuidKey(id), [...owners.get(uuidKey(id)) ?? [], row.row])
  for (const row of rows) if (row.ticket) {
    for (const id of [row.ticket.id, ...row.ticket.notes.map((note) => note.id)]) if ((owners.get(uuidKey(id))?.length ?? 0) > 1) row.issues.push({ row: row.row, field: 'id', code: 'duplicate_id' })
    for (const note of row.ticket.notes) {
      const owners = identityOwners.get(uuidKey(note.id)) ?? []
      if (owners.some((owner) => uuidKey(owner.id) !== uuidKey(row.ticket?.id ?? '') || !owner.notes.some((item) => uuidKey(item.id) === uuidKey(note.id) && item.text === note.text && item.author === note.author && item.createdAt === note.createdAt))) row.issues.push({ row: row.row, field: 'notes', code: 'note_conflict' })
    }
  }
  return { revision: data.revision, dataset: data.dataMode, sourceDataset: document.dataset, notesIncluded: document.notesIncluded, rows, categories, departments }
}

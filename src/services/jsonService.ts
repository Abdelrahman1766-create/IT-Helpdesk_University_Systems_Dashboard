import type { ExchangeDefinition, ImportDocument } from '../types/dataExchange'
import { DATA_LIMITS, DataError, isIsoDate, isNeutralId, isRecord } from '../domain/dataLimits'
import { isTemplateId } from '../domain/workspace'
import { categoryColors } from '../domain/catalogManagement'

export const parseJson = (text: string, maxBytes: number = DATA_LIMITS.fileBytes): unknown => {
  if (new TextEncoder().encode(text).byteLength > maxBytes) throw new DataError('file_size')
  try { return JSON.parse(text.replace(/^\uFEFF/, '')) as unknown } catch { throw new DataError('malformed') }
}

const definitions = (input: unknown): ExchangeDefinition[] => {
  if (!Array.isArray(input) || input.length > DATA_LIMITS.catalogEntries * 2 || !input.every((item: unknown) => isRecord(item) && isNeutralId(item.id) &&
    Object.keys(item).every((key) => ['id', 'label', 'color', 'archived'].includes(key)) &&
    (item.label === undefined || (typeof item.label === 'string' && item.label.trim() && item.label.length <= DATA_LIMITS.label)) &&
    (item.archived === undefined || typeof item.archived === 'boolean') && (item.color === undefined || categoryColors.some((color) => color === item.color)))) throw new DataError('malformed')
  const records = input as ExchangeDefinition[]
  if (new Set(records.map((item) => item.id)).size !== records.length) throw new DataError('duplicate_id')
  return records.map((item) => ({ id: item.id, ...(item.label === undefined ? {} : { label: item.label }), ...(item.color === undefined ? {} : { color: item.color }), ...(item.archived === undefined ? {} : { archived: item.archived }) }))
}

export const parseTicketJson = (text: string): ImportDocument => {
  const value = parseJson(text)
  if (!isRecord(value) || value.kind !== 'helpdesk-tickets' || value.schemaVersion !== 1) throw new DataError('schema')
  if (Object.keys(value).some((key) => !['kind', 'schemaVersion', 'exportedAt', 'dataset', 'workspace', 'options', 'categories', 'departments', 'tickets'].includes(key))) throw new DataError('malformed')
  if (!isIsoDate(value.exportedAt) || (value.dataset !== 'live' && value.dataset !== 'demo') || !isRecord(value.workspace) || !isTemplateId(value.workspace.templateId) ||
    !isRecord(value.options) || typeof value.options.includeNotes !== 'boolean' || typeof value.options.excludePersonal !== 'boolean' || !Array.isArray(value.tickets)) throw new DataError('malformed')
  if (value.tickets.length > DATA_LIMITS.importRecords) throw new DataError('limit')
  if (value.tickets.some((ticket: unknown) => isRecord(ticket) && Object.keys(ticket).some((key) => !['id', 'reference', 'origin', 'requesterName', 'department', 'departmentId', 'title', 'category', 'priority', 'status', 'description', 'createdAt', 'updatedAt', 'notes', 'archivedAt'].includes(key)))) throw new DataError('malformed')
  if (!value.options.includeNotes && value.tickets.some((ticket: unknown) => isRecord(ticket) && ticket.notes !== undefined)) throw new DataError('malformed')
  return { format: 'json', dataset: value.dataset, notesIncluded: value.options.includeNotes, records: value.tickets as unknown[], categories: definitions(value.categories), departments: definitions(value.departments) }
}

export const readLocalFile = async (file: File, extensions: readonly string[], maxBytes: number = DATA_LIMITS.fileBytes): Promise<string> => {
  const extension = file.name.split('.').pop()?.toLowerCase()
  if (!extension || !extensions.includes(extension)) throw new DataError('file_type')
  if (file.size > maxBytes) throw new DataError('file_size')
  try { return new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()) }
  catch { throw new DataError('encoding') }
}

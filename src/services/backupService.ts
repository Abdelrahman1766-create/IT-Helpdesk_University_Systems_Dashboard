import type { AppPreferences, WorkspaceBackup } from '../types/dataExchange'
import type { HelpdeskData } from '../types/workspace'
import { DATA_LIMITS, DataError, isIsoDate, isRecord } from '../domain/dataLimits'
import { isHelpdeskData } from '../domain/validation'
import { supportedLocales } from '../types/locale'
import { parseJson } from './jsonService'

const checksum = async (data: unknown): Promise<string> => {
  const buffer = new TextEncoder().encode(JSON.stringify(data))
  const digest = await crypto.subtle.digest('SHA-256', buffer)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
const validPreferences = (value: unknown): value is AppPreferences => isRecord(value) && Object.keys(value).every((key) => key === 'language' || key === 'theme') &&
  (value.language === undefined || supportedLocales.some((locale) => locale === value.language)) && (value.theme === undefined || value.theme === 'light' || value.theme === 'dark')

const validBackupData = (data: unknown): data is HelpdeskData => isHelpdeskData(data) &&
  data.tickets.length + data.demoTickets.length <= DATA_LIMITS.totalRecords && JSON.stringify(data).length <= DATA_LIMITS.stateCharacters &&
  (data.workspace === null || (data.workspace.customCategories.length <= DATA_LIMITS.catalogEntries && data.workspace.customDepartments.length <= DATA_LIMITS.catalogEntries)) &&
  [...data.tickets, ...data.demoTickets].every((ticket) => ticket.title.length <= DATA_LIMITS.title && ticket.description.length <= DATA_LIMITS.description &&
    ticket.requesterName.length <= DATA_LIMITS.shortText && ticket.department.length <= DATA_LIMITS.shortText && ticket.reference.length <= DATA_LIMITS.shortText &&
    isIsoDate(ticket.createdAt) && isIsoDate(ticket.updatedAt) && (ticket.archivedAt === undefined || isIsoDate(ticket.archivedAt)) &&
    ticket.notes.length <= DATA_LIMITS.notesPerTicket && ticket.notes.every((note) => note.text.length <= DATA_LIMITS.note && note.author.length <= DATA_LIMITS.shortText && isIsoDate(note.createdAt)))

export const createBackup = async (data: HelpdeskData, preferences: AppPreferences, now = new Date().toISOString()): Promise<WorkspaceBackup> => {
  if (!validBackupData(data) || !validPreferences(preferences) || !isIsoDate(now)) throw new DataError('malformed')
  const payload = { kind: 'helpdesk-backup' as const, schemaVersion: 1 as const, createdAt: now, storageSchemaVersion: 1 as const, data: structuredClone(data), preferences: { ...preferences } }
  return { ...payload, integrity: { algorithm: 'SHA-256', value: await checksum(payload) } }
}

export const parseBackup = async (text: string): Promise<WorkspaceBackup> => {
  const value = parseJson(text, DATA_LIMITS.backupFileBytes)
  if (!isRecord(value) || value.kind !== 'helpdesk-backup' || value.schemaVersion !== 1 || value.storageSchemaVersion !== 1) throw new DataError('schema')
  if (!isIsoDate(value.createdAt) || !validBackupData(value.data) || !validPreferences(value.preferences) ||
    value.data.tickets.length + value.data.demoTickets.length > DATA_LIMITS.totalRecords ||
    !isRecord(value.integrity) || value.integrity.algorithm !== 'SHA-256' || typeof value.integrity.value !== 'string' || !/^[a-f0-9]{64}$/.test(value.integrity.value)) throw new DataError('malformed')
  const payload: Omit<WorkspaceBackup, 'integrity'> = { kind: value.kind, schemaVersion: value.schemaVersion, createdAt: value.createdAt, storageSchemaVersion: value.storageSchemaVersion, data: value.data, preferences: value.preferences }
  if (await checksum(payload) !== value.integrity.value) throw new DataError('integrity')
  return { ...payload, integrity: { algorithm: 'SHA-256', value: value.integrity.value } }
}

import type { Ticket, TicketNote } from './ticket'
import type { CustomOption, DataMode, HelpdeskData, WorkspaceTemplateId } from './workspace'
import type { SupportedLocale } from './locale'
import type { DataErrorCode } from '../domain/dataLimits'

export type ExportScope = 'all' | 'filtered' | 'selected'
export interface ExportOptions { includeNotes: boolean; excludePersonal: boolean }
export interface ExchangeNote extends Omit<TicketNote, 'author'> { author?: string }
export interface ExchangeTicket extends Omit<Ticket, 'requesterName' | 'notes'> {
  requesterName?: string
  notes?: ExchangeNote[]
}
export interface ExchangeDefinition extends Partial<Omit<CustomOption, 'id'>> { id: string }
export interface TicketExchange {
  kind: 'helpdesk-tickets'
  schemaVersion: 1
  exportedAt: string
  dataset: DataMode
  workspace: { templateId: WorkspaceTemplateId; organizationName?: string; workspaceName?: string }
  options: ExportOptions
  categories: ExchangeDefinition[]
  departments: ExchangeDefinition[]
  tickets: ExchangeTicket[]
}
export interface AppPreferences { language?: SupportedLocale; theme?: 'light' | 'dark' }
export interface WorkspaceBackup {
  kind: 'helpdesk-backup'
  schemaVersion: 1
  createdAt: string
  storageSchemaVersion: 1
  data: HelpdeskData
  preferences: AppPreferences
  integrity: { algorithm: 'SHA-256'; value: string }
}
export interface ImportDocument {
  format: 'csv' | 'json'
  dataset?: DataMode
  notesIncluded: boolean
  records: unknown[]
  categories: ExchangeDefinition[]
  departments: ExchangeDefinition[]
}
export interface ImportIssue { row: number; field: string; code: DataErrorCode }
export interface ImportRow { row: number; ticket?: Ticket; issues: ImportIssue[]; existing: boolean; otherDataset?: boolean }
export interface ImportReview {
  revision: string
  dataset: DataMode
  sourceDataset?: DataMode
  notesIncluded: boolean
  rows: ImportRow[]
  categories: CustomOption[]
  departments: CustomOption[]
}
export type DuplicateStrategy = 'skip' | 'clone' | 'update'
export interface ImportChoices {
  strategy: DuplicateStrategy
  reviewedRows: number[]
  validOnly: boolean
  allowDatasetChange: boolean
  confirmUpdates: boolean
}
export interface ImportSummary { added: number; updated: number; skipped: number; invalid: number }
export type ColumnMapping = Record<string, string>

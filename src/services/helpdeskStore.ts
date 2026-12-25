import { createDemoTickets } from '../data/workspaceSamples'
import { addTicketNote, changeTicketStatus, createTicket, newId, updateTicket } from '../domain/tickets'
import { categoryIdsFor, configureWorkspace } from '../domain/workspace'
import type { TicketFormValues, TicketStatus } from '../types/ticket'
import type { DataMode, HelpdeskData, WorkspacePreferences } from '../types/workspace'
import type { SupportedLocale } from '../types/locale'
import { emptyData, loadData, PersistenceError, persistData, type LoadResult, type StorageAdapter, type StorageIssue } from './persistence'
import { applyBulkAction, type BulkAction } from '../domain/bulkActions'
import { archiveDefinition, saveDefinition, type CatalogKind, type CategoryColor } from '../domain/catalogManagement'
import { applyImport } from '../domain/importData'
import { DataError, DATA_LIMITS } from '../domain/dataLimits'
import type { ImportChoices, ImportReview, WorkspaceBackup } from '../types/dataExchange'
import { parseBackup } from './backupService'
import type { Ticket } from '../types/ticket'

export type ActionResult<T = undefined> = { ok: true; value: T } | { ok: false }
export interface StoreSnapshot {
  data: HelpdeskData
  issue: StorageIssue | null
  locked: boolean
  actionError: string | null
}

export class HelpdeskStore {
  private loaded: LoadResult
  private snapshot: StoreSnapshot
  private listeners = new Set<() => void>()
  private readonly storage: StorageAdapter

  constructor(storage: StorageAdapter) {
    this.storage = storage
    this.loaded = loadData(storage)
    this.snapshot = { data: this.loaded.data, issue: this.loaded.issue, locked: this.loaded.issue !== null, actionError: null }
  }

  getSnapshot = () => this.snapshot
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  private publish(snapshot: StoreSnapshot) {
    this.snapshot = snapshot
    this.listeners.forEach((listener) => listener())
  }

  private commit<T>(update: (data: HelpdeskData) => { data: HelpdeskData; value: T }, protect = false): ActionResult<T> {
    if (this.snapshot.locked) return { ok: false }
    try {
      const { data, value } = update(this.snapshot.data)
      this.loaded = persistData(this.storage, this.loaded, { ...data, revision: newId() }, false, protect)
      this.publish({ data: this.loaded.data, issue: null, locked: false, actionError: null })
      return { ok: true, value }
    } catch (error) {
      const issue = error instanceof PersistenceError ? error.issue : null
      this.publish({ ...this.snapshot, issue, locked: issue === 'conflict' || issue === 'corrupted', actionError: issue ? null : error instanceof Error ? error.message : 'operation_failed' })
      return { ok: false }
    }
  }

  initialize = () => {
    if (!this.loaded.needsMigration || this.snapshot.locked) return
    const result = this.commit((data) => ({ data, value: undefined }))
    if (!result.ok) this.publish({ ...this.snapshot, locked: true })
  }

  reload = () => {
    this.loaded = loadData(this.storage)
    this.publish({ data: this.loaded.data, issue: this.loaded.issue, locked: this.loaded.issue !== null, actionError: null })
    this.initialize()
  }

  markConflict = () => this.publish({ ...this.snapshot, issue: 'conflict', locked: true })

  recover = (): ActionResult => {
    try {
      this.loaded = persistData(this.storage, this.loaded, emptyData(), true)
      this.publish({ data: this.loaded.data, issue: null, locked: false, actionError: null })
      return { ok: true, value: undefined }
    } catch (error) {
      this.publish({ ...this.snapshot, issue: error instanceof PersistenceError ? error.issue : 'write_failed', locked: true })
      return { ok: false }
    }
  }

  getRecoveryText = () => this.loaded.expectedRaw ?? this.loaded.legacyRaw

  saveWorkspace = (values: WorkspacePreferences, initialMode: DataMode = 'live', locale: SupportedLocale = 'ru', demo?: Ticket[]) => this.commit((data) => {
    const workspace = configureWorkspace(values, data.workspace)
    return {
      data: {
        ...data, workspace,
        dataMode: data.workspace ? data.dataMode : initialMode,
        demoTickets: !data.workspace && initialMode === 'demo' && data.demoTickets.length === 0 ? demo ?? createDemoTickets(workspace.templateId, data.tickets, locale) : data.demoTickets,
      }, value: undefined,
    }
  })

  setDataMode = (mode: DataMode, locale: SupportedLocale = 'ru', demo?: Ticket[], revision?: string) => this.commit((data) => {
    if (!data.workspace || (mode !== 'demo' && mode !== 'live')) throw new Error('invalid_workspace')
    if (revision !== undefined && revision !== data.revision) throw new DataError('stale_preview')
    return { data: { ...data, dataMode: mode, demoTickets: mode === 'demo' && data.demoTickets.length === 0 ? demo ?? createDemoTickets(data.workspace.templateId, data.tickets, locale) : data.demoTickets }, value: undefined }
  })

  addTicket = (values: TicketFormValues) => this.commit((data) => {
    if (!data.workspace) throw new Error('invalid_workspace')
    const ticket = createTicket(values, [...data.tickets, ...data.demoTickets], categoryIdsFor(data.workspace, [...data.tickets, ...data.demoTickets]), data.dataMode === 'demo' ? 'demo' : 'user')
    const key = data.dataMode === 'demo' ? 'demoTickets' : 'tickets'
    return { data: { ...data, [key]: [ticket, ...data[key]] }, value: ticket }
  })

  private modifyTickets(update: (tickets: HelpdeskData['tickets'], data: HelpdeskData) => HelpdeskData['tickets']) {
    return this.commit((data) => {
      const key = data.dataMode === 'demo' ? 'demoTickets' : 'tickets'
      return { data: { ...data, [key]: update(data[key], data) }, value: undefined }
    })
  }

  deleteTicket = (id: string) => this.modifyTickets((tickets) => {
    if (!tickets.some((ticket) => ticket.id === id)) throw new Error('ticket_not_found')
    return tickets.filter((ticket) => ticket.id !== id)
  })
  changeStatus = (id: string, status: TicketStatus) => this.modifyTickets((tickets) => changeTicketStatus(tickets, id, status))
  updateTicket = (id: string, patch: Partial<TicketFormValues>) => this.modifyTickets((tickets, data) => {
    if (!data.workspace) throw new Error('invalid_workspace')
    return updateTicket(tickets, id, patch, categoryIdsFor(data.workspace, [...data.tickets, ...data.demoTickets]))
  })
  addNote = (id: string, text: string, author: string) => this.modifyTickets((tickets) => addTicketNote(tickets, id, text, author))
  resetDemo = (locale: SupportedLocale = 'ru', demo?: Ticket[], revision?: string) => this.commit((data) => {
    if (!data.workspace) throw new Error('invalid_workspace')
    if (revision !== undefined && revision !== data.revision) throw new DataError('stale_preview')
    return { data: { ...data, demoTickets: demo ?? createDemoTickets(data.workspace.templateId, [...data.tickets, ...data.demoTickets], locale) }, value: undefined }
  }, true)

  bulkChange = (ids: readonly string[], action: BulkAction, revision: string) => this.commit((data) => {
    if (data.revision !== revision) throw new DataError('stale_preview')
    return { data: applyBulkAction(data, ids, action), value: undefined }
  }, true)

  saveCatalogDefinition = (kind: CatalogKind, label: string, color: CategoryColor, id?: string) => this.commit((data) => {
    if (!data.workspace) throw new DataError('required')
    const workspace = saveDefinition(data.workspace, kind, label, color, id)
    const previous = kind === 'departments' && id ? data.workspace.customDepartments.find((item) => item.id === id) : undefined
    const linkHistorical = (tickets: Ticket[]) => previous ? tickets.map((ticket) => !ticket.departmentId && ticket.department === previous.label ? { ...ticket, departmentId: previous.id } : ticket) : tickets
    return { data: { ...data, workspace, tickets: linkHistorical(data.tickets), demoTickets: linkHistorical(data.demoTickets) }, value: undefined }
  }, true)

  archiveCatalogDefinition = (kind: CatalogKind, id: string, archived: boolean) => this.commit((data) => {
    if (!data.workspace) throw new DataError('required')
    return { data: { ...data, workspace: archiveDefinition(data.workspace, kind, id, archived, [...data.tickets, ...data.demoTickets]) }, value: undefined }
  }, true)

  importTickets = (review: ImportReview, choices: ImportChoices) => this.commit((data) => {
    const imported = applyImport(data, review, choices)
    return { data: imported.data, value: imported.summary }
  }, true)

  restoreBackup = async (backup: WorkspaceBackup, revision: string): Promise<ActionResult> => {
    try {
      const validated = await parseBackup(JSON.stringify(backup))
      return this.commit((data) => {
        if (data.revision !== revision) throw new DataError('stale_preview')
        if (JSON.stringify(validated.data).length > DATA_LIMITS.stateCharacters) throw new DataError('limit')
        return { data: structuredClone(validated.data), value: undefined }
      }, true)
    } catch (error) {
      this.publish({ ...this.snapshot, actionError: error instanceof DataError ? error.code : 'malformed' })
      return { ok: false }
    }
  }
}

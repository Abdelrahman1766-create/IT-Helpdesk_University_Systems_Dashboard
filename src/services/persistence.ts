import { mockTickets } from '../data/mockTickets'
import { newId, uniqueId, type IdFactory } from '../domain/tickets'
import { isHelpdeskData, isLegacyTicket } from '../domain/validation'
import { configureWorkspace } from '../domain/workspace'
import type { Ticket } from '../types/ticket'
import type { HelpdeskData } from '../types/workspace'

export const STORAGE_KEY = 'it-helpdesk:state'
export const LEGACY_KEY = 'it-helpdesk:tickets'
export const BACKUP_PREFIX = 'it-helpdesk:backup:'
export interface StorageAdapter {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem?(key: string): void
}
export type StorageIssue = 'corrupted' | 'unsupported_version' | 'unavailable' | 'write_failed' | 'conflict' | 'backup_failed'
export interface LoadResult {
  data: HelpdeskData
  expectedRaw: string | null
  legacyRaw: string | null
  issue: StorageIssue | null
  needsMigration: boolean
}

export const emptyData = (): HelpdeskData => ({ schemaVersion: 1, revision: newId(), workspace: null, tickets: [], demoTickets: [], dataMode: 'live' })

export const migrateLegacy = (input: unknown, factory: IdFactory = newId): HelpdeskData => {
  if (!Array.isArray(input) || !input.every(isLegacyTicket)) throw new Error('corrupted')
  const knownDemo = input.length > 0 && input.every((ticket) => mockTickets.some((sample) => JSON.stringify(sample) === JSON.stringify(ticket)))
  const used = new Set<string>()
  const nextId = () => {
    const id = uniqueId(used, factory)
    used.add(id)
    return id
  }
  const migrated: Ticket[] = input.map((ticket) => ({
    ...ticket, id: nextId(), reference: ticket.id, origin: knownDemo ? 'demo' : 'legacy',
    notes: ticket.notes.map((note) => ({ ...note, id: nextId() })),
  }))
  return {
    schemaVersion: 1, revision: nextId(),
    workspace: configureWorkspace({ organizationName: 'Организация', workspaceName: 'IT Helpdesk', templateId: 'university' }),
    tickets: knownDemo ? [] : migrated, demoTickets: knownDemo ? migrated : [], dataMode: knownDemo ? 'demo' : 'live',
  }
}

export const loadData = (storage: StorageAdapter): LoadResult => {
  let expectedRaw: string | null = null
  let legacyRaw: string | null = null
  try {
    expectedRaw = storage.getItem(STORAGE_KEY)
    if (expectedRaw !== null) {
      let parsed: unknown
      try { parsed = JSON.parse(expectedRaw) } catch { return { data: emptyData(), expectedRaw, legacyRaw, issue: 'corrupted', needsMigration: false } }
      if (typeof parsed === 'object' && parsed !== null && 'schemaVersion' in parsed && parsed.schemaVersion !== 1) {
        return { data: emptyData(), expectedRaw, legacyRaw, issue: 'unsupported_version', needsMigration: false }
      }
      return isHelpdeskData(parsed)
        ? { data: parsed, expectedRaw, legacyRaw, issue: null, needsMigration: false }
        : { data: emptyData(), expectedRaw, legacyRaw, issue: 'corrupted', needsMigration: false }
    }
    legacyRaw = storage.getItem(LEGACY_KEY)
    if (legacyRaw === null) return { data: emptyData(), expectedRaw, legacyRaw, issue: null, needsMigration: false }
    try {
      const parsed: unknown = JSON.parse(legacyRaw)
      return { data: migrateLegacy(parsed), expectedRaw, legacyRaw, issue: null, needsMigration: true }
    } catch { return { data: emptyData(), expectedRaw, legacyRaw, issue: 'corrupted', needsMigration: false } }
  } catch { return { data: emptyData(), expectedRaw, legacyRaw, issue: 'unavailable', needsMigration: false } }
}

export class PersistenceError extends Error {
  readonly issue: StorageIssue
  constructor(issue: StorageIssue) { super(issue); this.issue = issue }
}

export const persistData = (storage: StorageAdapter, loaded: LoadResult, data: HelpdeskData, recovery = false, protect = false): LoadResult => {
  if (!isHelpdeskData(data)) throw new Error('invalid_state')
  try {
    if (storage.getItem(STORAGE_KEY) !== loaded.expectedRaw ||
      (loaded.expectedRaw === null && storage.getItem(LEGACY_KEY) !== loaded.legacyRaw)) throw new PersistenceError('conflict')
    if (loaded.issue && !recovery) throw new PersistenceError(loaded.issue)
    const rawToBackUp = recovery ? loaded.expectedRaw ?? loaded.legacyRaw : loaded.needsMigration ? loaded.legacyRaw : protect ? loaded.expectedRaw ?? JSON.stringify(loaded.data) : null
    if (rawToBackUp !== null) {
      try {
        const key = `${BACKUP_PREFIX}${newId()}`
        storage.setItem(key, rawToBackUp)
        if (storage.getItem(key) !== rawToBackUp) throw new Error('backup_verification_failed')
      } catch { throw new PersistenceError('backup_failed') }
    }
    if (storage.getItem(STORAGE_KEY) !== loaded.expectedRaw ||
      (loaded.expectedRaw === null && storage.getItem(LEGACY_KEY) !== loaded.legacyRaw)) throw new PersistenceError('conflict')
    const raw = JSON.stringify(data)
    let writeFailed = false
    try { storage.setItem(STORAGE_KEY, raw) } catch { writeFailed = true }
    let current: string | null
    try { current = storage.getItem(STORAGE_KEY) } catch { throw new PersistenceError('corrupted') }
    if (writeFailed || current !== raw) {
      if (current === loaded.expectedRaw) throw new PersistenceError('write_failed')
      if (current !== raw && current !== null) {
        let validJson = false
        try { JSON.parse(current); validJson = true } catch { /* Keep malformed readback before rollback. */ }
        if (validJson) throw new PersistenceError('conflict')
        try {
          const key = `${BACKUP_PREFIX}${newId()}`
          storage.setItem(key, current)
          if (storage.getItem(key) !== current) throw new Error('backup_verification_failed')
        } catch { throw new PersistenceError('corrupted') }
      }
      try {
        if (loaded.expectedRaw === null) storage.removeItem?.(STORAGE_KEY)
        else storage.setItem(STORAGE_KEY, loaded.expectedRaw)
        if (storage.getItem(STORAGE_KEY) !== loaded.expectedRaw) throw new Error('rollback_failed')
      } catch { throw new PersistenceError('corrupted') }
      throw new PersistenceError('write_failed')
    }
    return { data, expectedRaw: raw, legacyRaw: loaded.legacyRaw, issue: null, needsMigration: false }
  } catch (error) {
    if (error instanceof PersistenceError) throw error
    throw new PersistenceError('write_failed')
  }
}

export const browserStorage: StorageAdapter = {
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
  removeItem: (key) => window.localStorage.removeItem(key),
}

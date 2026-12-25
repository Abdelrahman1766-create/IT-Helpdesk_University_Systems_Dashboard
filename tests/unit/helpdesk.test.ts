import { describe, expect, it } from 'vitest'
import { mockTickets } from '../../src/data/mockTickets'
import { createDemoTickets } from '../../src/data/workspaceSamples'
import { addTicketNote, changeTicketStatus, createTicket, selectTickets, ticketStatistics, uniqueId, updateTicket, uuidPattern, validateTicket } from '../../src/domain/tickets'
import { isHelpdeskData } from '../../src/domain/validation'
import { categoryIdsFor, configureWorkspace, getTemplate, workspaceTemplates } from '../../src/domain/workspace'
import { HelpdeskStore } from '../../src/services/helpdeskStore'
import { BACKUP_PREFIX, LEGACY_KEY, loadData, migrateLegacy, STORAGE_KEY, type StorageAdapter } from '../../src/services/persistence'
import type { Ticket, TicketFormValues } from '../../src/types/ticket'

class MemoryStorage implements StorageAdapter {
  entries = new Map<string, string>()
  failWrites = false
  failBackups = false
  failReads = false
  getItem(key: string) {
    if (this.failReads) throw new Error('denied')
    return this.entries.get(key) ?? null
  }
  setItem(key: string, value: string) {
    if (this.failWrites || (this.failBackups && key.startsWith(BACKUP_PREFIX))) throw new Error('quota')
    this.entries.set(key, value)
  }
}

const preferences = { organizationName: 'Acme', workspaceName: 'Support', templateId: 'it-services' } as const
const values: TicketFormValues = { requesterName: 'Alice', department: 'Engineering', title: 'Monitor not working', description: 'External monitor does not receive a signal.', category: 'hardware', priority: 'high', status: 'open' }
const create = () => createTicket(values, [], ['hardware'])
const initialized = () => {
  const storage = new MemoryStorage()
  const store = new HelpdeskStore(storage)
  expect(store.saveWorkspace(preferences).ok).toBe(true)
  return { storage, store }
}

describe('ticket domain', () => {
  it('creates validated tickets with exact user content and UUIDs', () => {
    const ticket = createTicket({ ...values, title: `  ${values.title}  ` }, [], ['hardware'])
    expect(ticket.id).toMatch(uuidPattern)
    expect(ticket.reference).toMatch(/^TCK-[A-F0-9]{8}$/)
    expect(ticket.title).toBe(`  ${values.title}  `)
    expect(ticket.origin).toBe('user')
    expect(ticket.notes).toEqual([])
  })
  it('generates unique internal and display identifiers in a batch', () => {
    const tickets: Ticket[] = []
    for (let index = 0; index < 500; index += 1) tickets.push(createTicket(values, tickets, ['hardware']))
    expect(new Set(tickets.map((ticket) => ticket.id)).size).toBe(500)
    expect(new Set(tickets.map((ticket) => ticket.reference)).size).toBe(500)
  })
  it('rejects repeated identifier factories instead of accepting duplicates', () => {
    const id = create().id
    expect(() => uniqueId(new Set([id]), () => id)).toThrow('duplicate_id')
  })
  it('rejects invalid input and returns language-neutral validation codes', () => {
    expect(validateTicket({ ...values, title: ' ', requesterName: 'a', category: 'unknown', description: 'x'.repeat(10001) }, ['hardware'])).toEqual({ title: 'required', requesterName: 'too_short', category: 'invalid_option', description: 'too_long' })
    expect(() => createTicket({ ...values, status: 'bad' as never }, [], ['hardware'])).toThrow('invalid_ticket')
  })
  it('updates validated fields without changing identity or creation date', () => {
    const ticket = create()
    const updated = updateTicket([ticket], ticket.id, { priority: 'low', category: 'network' }, ['hardware', 'network'], '2026-12-21T11:00:00.000Z')[0]
    expect(updated).toMatchObject({ id: ticket.id, reference: ticket.reference, createdAt: ticket.createdAt, priority: 'low', category: 'network' })
    expect(ticket.priority).toBe('high')
    expect(() => updateTicket([ticket], ticket.id, { category: 'bad' }, ['hardware'])).toThrow('invalid_ticket')
  })
  it('validates status changes and missing tickets', () => {
    const ticket = create()
    expect(changeTicketStatus([ticket], ticket.id, 'resolved')[0]?.status).toBe('resolved')
    expect(() => changeTicketStatus([ticket], ticket.id, 'bad' as never)).toThrow('invalid_status')
    expect(() => changeTicketStatus([], ticket.id, 'resolved')).toThrow('ticket_not_found')
  })
  it('adds UUID notes immutably and rejects blank or oversized notes', () => {
    const ticket = create()
    const updated = addTicketNote([ticket], ticket.id, '  Checked cable  ', 'Operator')[0]
    expect(updated?.notes[0]?.id).toMatch(uuidPattern)
    expect(updated?.notes[0]?.text).toBe('  Checked cable  ')
    expect(ticket.notes).toHaveLength(0)
    expect(() => addTicketNote([ticket], ticket.id, ' ', 'Operator')).toThrow('invalid_note')
    expect(() => addTicketNote([ticket], ticket.id, 'x'.repeat(5001), 'Operator')).toThrow('invalid_note')
  })
  it('combines search, status, priority, reference and date sorting without mutation', () => {
    const first = { ...create(), createdAt: '2026-12-20T11:00:00.000Z' }
    const second = { ...create(), requesterName: 'Борис', department: 'Финансы', status: 'resolved' as const, createdAt: '2026-12-21T11:00:00.000Z' }
    const tickets = [first, second]
    const defaults = { query: '', status: 'all', priority: 'all', sortOrder: 'newest' } as const
    expect(selectTickets(tickets, defaults)[0]).toBe(second)
    expect(selectTickets(tickets, { ...defaults, query: 'ФИНАНСЫ' })).toEqual([second])
    expect(selectTickets(tickets, { ...defaults, query: 'борис', status: 'open' })).toEqual([])
    expect(selectTickets(tickets, { ...defaults, query: first.reference })).toEqual([first])
    expect(selectTickets(tickets, { ...defaults, query: 'monitor', priority: 'low' })).toEqual([])
    expect(selectTickets(tickets, { ...defaults, sortOrder: 'oldest' })[0]).toBe(first)
    expect(tickets[0]).toBe(first)
  })
  it('counts only unresolved high-priority tickets and handles zero accurately', () => {
    expect(ticketStatistics([])).toEqual({ total: 0, open: 0, inProgress: 0, resolved: 0, high: 0 })
    expect(ticketStatistics([create(), { ...create(), status: 'resolved' }, { ...create(), status: 'in-progress', priority: 'low' }])).toEqual({ total: 3, open: 1, inProgress: 1, resolved: 1, high: 1 })
  })
})

describe('workspace templates and data isolation', () => {
  it.each(workspaceTemplates)('provides valid, separate sample tickets for $id', (template) => {
    expect(template.categoryIds).toHaveLength(5)
    expect(template.departmentIds.length).toBeGreaterThan(0)
    const samples = createDemoTickets(template.id)
    expect(samples).toHaveLength(2)
    expect(samples.every((ticket) => ticket.origin === 'demo' && template.categoryIds.includes(ticket.category))).toBe(true)
  })
  it('starts fresh without implicitly seeding or writing demo data', () => {
    const storage = new MemoryStorage()
    const store = new HelpdeskStore(storage)
    store.initialize()
    expect(store.getSnapshot().data.workspace).toBeNull()
    expect(storage.entries.size).toBe(0)
    store.saveWorkspace(preferences)
    expect(store.getSnapshot().data.tickets).toEqual([])
    expect(store.getSnapshot().data.demoTickets).toEqual([])
  })
  it('keeps existing work and demo records when workspace preferences are saved', () => {
    const { store } = initialized()
    store.addTicket(values)
    store.setDataMode('demo', 'ar')
    const { tickets, demoTickets } = structuredClone(store.getSnapshot().data)
    expect(store.saveWorkspace(preferences, 'demo', 'ar').ok).toBe(true)
    expect(store.getSnapshot().data.tickets).toEqual(tickets)
    expect(store.getSnapshot().data.demoTickets).toEqual(demoTickets)
  })
  it('switches every template without modifying any existing tickets or custom preferences', () => {
    const { store } = initialized()
    store.addTicket(values)
    const before = structuredClone(store.getSnapshot().data.tickets)
    for (const template of workspaceTemplates) {
      expect(store.saveWorkspace({ ...preferences, templateId: template.id }).ok).toBe(true)
      expect(store.getSnapshot().data.tickets).toEqual(before)
      const workspace = store.getSnapshot().data.workspace
      expect(workspace && categoryIdsFor(workspace, before)).toContain('hardware')
    }
    const custom = configureWorkspace(preferences)
    custom.customCategories = [{ id: 'custom-service', label: 'Custom service' }]
    expect(configureWorkspace({ ...preferences, templateId: 'e-commerce' }, custom).customCategories).toEqual(custom.customCategories)
  })
  it('keeps demo creation, editing and reset entirely separate from working tickets', () => {
    const { store } = initialized()
    store.addTicket(values)
    const live = structuredClone(store.getSnapshot().data.tickets)
    store.setDataMode('demo')
    const result = store.addTicket(values)
    expect(result.ok && result.value.origin).toBe('demo')
    store.resetDemo()
    expect(store.getSnapshot().data.tickets).toEqual(live)
    store.setDataMode('live')
    expect(store.getSnapshot().data.tickets).toEqual(live)
  })
  it('rejects invalid workspace names and templates without changing stored data', () => {
    const { store, storage } = initialized()
    const raw = storage.getItem(STORAGE_KEY)
    expect(store.saveWorkspace({ ...preferences, organizationName: ' ' }).ok).toBe(false)
    expect(store.saveWorkspace({ ...preferences, templateId: 'missing' as never }).ok).toBe(false)
    expect(storage.getItem(STORAGE_KEY)).toBe(raw)
    expect(() => getTemplate('missing' as never)).toThrow('invalid_template')
  })
})

describe('versioned persistence and recovery', () => {
  it('migrates existing content, references and notes without changing the legacy key', () => {
    const storage = new MemoryStorage()
    const input = [{ ...mockTickets[0], title: 'Existing custom request' }]
    const raw = JSON.stringify(input)
    storage.setItem(LEGACY_KEY, raw)
    const store = new HelpdeskStore(storage)
    expect(storage.getItem(STORAGE_KEY)).toBeNull()
    store.initialize()
    const state = store.getSnapshot().data
    expect(state.tickets[0]).toMatchObject({ reference: 'TCK-2401', title: 'Existing custom request', origin: 'legacy' })
    expect(state.tickets[0]?.notes[0]?.text).toBe(mockTickets[0]?.notes[0]?.text)
    expect(state.tickets[0]?.id).toMatch(uuidPattern)
    expect(storage.getItem(LEGACY_KEY)).toBe(raw)
    expect([...storage.entries].some(([key, value]) => key.startsWith(BACKUP_PREFIX) && value === raw)).toBe(true)
    expect(loadData(storage).data).toEqual(state)
  })
  it('isolates exactly recognized original sample data in the demo collection', () => {
    const state = migrateLegacy(mockTickets)
    expect(state.tickets).toEqual([])
    expect(state.demoTickets).toHaveLength(6)
    expect(state.dataMode).toBe('demo')
    expect(migrateLegacy([]).dataMode).toBe('live')
  })
  it('preserves duplicate legacy references with distinct new internal identifiers', () => {
    const source = mockTickets[0]
    const state = migrateLegacy([source, source])
    expect(state.demoTickets.map((ticket) => ticket.reference)).toEqual(['TCK-2401', 'TCK-2401'])
    expect(new Set(state.demoTickets.map((ticket) => ticket.id)).size).toBe(2)
    expect(isHelpdeskData(state)).toBe(true)
  })
  it('backs up once and does not migrate again on subsequent initialization', () => {
    const storage = new MemoryStorage()
    storage.setItem(LEGACY_KEY, JSON.stringify(mockTickets))
    const store = new HelpdeskStore(storage)
    store.initialize()
    const raw = storage.getItem(STORAGE_KEY)
    store.initialize()
    new HelpdeskStore(storage).initialize()
    expect(storage.getItem(STORAGE_KEY)).toBe(raw)
    expect([...storage.entries.keys()].filter((key) => key.startsWith(BACKUP_PREFIX))).toHaveLength(1)
  })
  it.each(['{broken', 'null', '{}', '[]'])('locks corrupted state without overwriting %s', (raw) => {
    const storage = new MemoryStorage()
    storage.setItem(STORAGE_KEY, raw)
    const store = new HelpdeskStore(storage)
    store.initialize()
    expect(store.getSnapshot().issue).toBe('corrupted')
    expect(store.saveWorkspace(preferences).ok).toBe(false)
    expect(storage.getItem(STORAGE_KEY)).toBe(raw)
  })
  it('does not silently fall back to legacy data for an unsupported new version', () => {
    const storage = new MemoryStorage()
    storage.setItem(STORAGE_KEY, '{"schemaVersion":2}')
    storage.setItem(LEGACY_KEY, JSON.stringify(mockTickets))
    expect(loadData(storage).issue).toBe('unsupported_version')
    expect(loadData(storage).data.demoTickets).toEqual([])
  })
  it('rejects structurally valid but inconsistent persisted data', () => {
    const { store } = initialized()
    store.addTicket(values)
    const state = structuredClone(store.getSnapshot().data)
    const ticket = state.tickets[0]
    expect(ticket).toBeDefined()
    if (!ticket) throw new Error('missing_fixture')
    state.tickets.push(ticket)
    expect(isHelpdeskData(state)).toBe(false)
    state.tickets.pop()
    ticket.createdAt = 'invalid'
    expect(isHelpdeskData(state)).toBe(false)
  })
  it('does not claim success or change in-memory data after failed writes', () => {
    const { store, storage } = initialized()
    const before = store.getSnapshot().data
    const raw = storage.getItem(STORAGE_KEY)
    storage.failWrites = true
    expect(store.addTicket(values).ok).toBe(false)
    expect(store.getSnapshot().issue).toBe('write_failed')
    expect(store.getSnapshot().data).toBe(before)
    storage.failWrites = false
    expect(storage.getItem(STORAGE_KEY)).toBe(raw)
    expect(store.addTicket(values).ok).toBe(true)
  })
  it('handles denied reads and permits recovery after storage becomes available', () => {
    const storage = new MemoryStorage()
    storage.failReads = true
    const store = new HelpdeskStore(storage)
    expect(store.getSnapshot().issue).toBe('unavailable')
    storage.failReads = false
    store.reload()
    expect(store.getSnapshot().locked).toBe(false)
  })
  it('requires a verified backup before explicit corrupted-state recovery', () => {
    const storage = new MemoryStorage()
    storage.setItem(STORAGE_KEY, '{broken')
    const store = new HelpdeskStore(storage)
    storage.failBackups = true
    expect(store.recover().ok).toBe(false)
    expect(storage.getItem(STORAGE_KEY)).toBe('{broken')
    storage.failBackups = false
    expect(store.recover().ok).toBe(true)
    expect([...storage.entries].some(([key, raw]) => key.startsWith(BACKUP_PREFIX) && raw === '{broken')).toBe(true)
    expect(store.getSnapshot().data.workspace).toBeNull()
  })
  it('does not migrate if the backup cannot be saved', () => {
    const storage = new MemoryStorage()
    const raw = JSON.stringify(mockTickets)
    storage.setItem(LEGACY_KEY, raw)
    storage.failBackups = true
    const store = new HelpdeskStore(storage)
    store.initialize()
    expect(store.getSnapshot().locked).toBe(true)
    expect(store.getSnapshot().issue).toBe('backup_failed')
    expect(storage.getItem(LEGACY_KEY)).toBe(raw)
    expect(storage.getItem(STORAGE_KEY)).toBeNull()
  })
  it('detects stale writers and never overwrites newer data', () => {
    const { storage, store: first } = initialized()
    const second = new HelpdeskStore(storage)
    first.addTicket(values)
    const newer = storage.getItem(STORAGE_KEY)
    expect(second.addTicket(values).ok).toBe(false)
    expect(second.getSnapshot().issue).toBe('conflict')
    expect(storage.getItem(STORAGE_KEY)).toBe(newer)
    second.reload()
    expect(second.getSnapshot().data.tickets).toHaveLength(1)
  })
  it('preserves intentionally emptied ticket collections after reload', () => {
    const { storage, store } = initialized()
    const result = store.addTicket(values)
    if (!result.ok) throw new Error('creation_failed')
    store.deleteTicket(result.value.id)
    expect(new HelpdeskStore(storage).getSnapshot().data.tickets).toEqual([])
  })
})

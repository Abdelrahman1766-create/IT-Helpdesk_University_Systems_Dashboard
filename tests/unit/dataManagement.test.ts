import { describe, expect, it } from 'vitest'
import { HelpdeskStore } from '../../src/services/helpdeskStore'
import { BACKUP_PREFIX, STORAGE_KEY, type StorageAdapter } from '../../src/services/persistence'
import { parseCsv, mapCsv, serializeCsv, serializeIssues, csvFields } from '../../src/services/csvService'
import { parseTicketJson, parseJson, readLocalFile } from '../../src/services/jsonService'
import { createBackup, parseBackup } from '../../src/services/backupService'
import { sampleExchange } from '../../src/domain/samples'
import { prepareImport, emptyMappings } from '../../src/domain/importValidation'
import { createTicketExchange } from '../../src/domain/exportData'
import { createAiInput, isAiInput, isAiResults } from '../../src/domain/aiContract'
import { resolveDefinitions } from '../../src/domain/definitionMappings'
import { applyBulkAction } from '../../src/domain/bulkActions'
import { archiveDefinition, definitionUsage, saveDefinition } from '../../src/domain/catalogManagement'
import { DATA_LIMITS, isIsoDate } from '../../src/domain/dataLimits'
import { ticketStatistics } from '../../src/domain/tickets'
import type { ImportChoices, ImportReview } from '../../src/types/dataExchange'

const now = '2026-12-22T12:00:00.000Z'
class MemoryStorage implements StorageAdapter {
  entries = new Map<string, string>()
  fail: 'backup' | 'main' | null = null
  corruptNextWrite = false
  staleOnBackup = false
  throwAfterWrite = false
  changeAfterWrite: string | null = null
  getItem(key: string) { return this.entries.get(key) ?? null }
  setItem(key: string, value: string) {
    if (this.fail === 'backup' && key.startsWith(BACKUP_PREFIX) || this.fail === 'main' && key === STORAGE_KEY) throw new Error('quota')
    if (key === STORAGE_KEY && this.corruptNextWrite) { this.corruptNextWrite = false; this.entries.set(key, '{bad-write'); return }
    this.entries.set(key, value)
    if (key === STORAGE_KEY && this.throwAfterWrite) { this.throwAfterWrite = false; throw new Error('after-write failure') }
    if (key === STORAGE_KEY && this.changeAfterWrite !== null) { this.entries.set(key, this.changeAfterWrite); this.changeAfterWrite = null }
    if (key.startsWith(BACKUP_PREFIX) && this.staleOnBackup) this.entries.set(STORAGE_KEY, 'external-change')
  }
  removeItem(key: string) { this.entries.delete(key) }
}
const setup = () => {
  const storage = new MemoryStorage()
  const store = new HelpdeskStore(storage)
  expect(store.saveWorkspace({ organizationName: 'Example', workspaceName: 'Support', templateId: 'it-services' }).ok).toBe(true)
  return { store, storage }
}
const document = (exchange = sampleExchange(now)) => parseTicketJson(JSON.stringify(exchange))
const choices = (review: ImportReview, patch: Partial<ImportChoices> = {}): ImportChoices => ({ strategy: 'skip', reviewedRows: review.rows.filter((row) => !row.issues.length).map((row) => row.row), validOnly: false, allowDatasetChange: false, confirmUpdates: false, ...patch })
const imported = () => {
  const result = setup()
  const review = prepareImport(document(), result.store.getSnapshot().data, emptyMappings(), now)
  expect(result.store.importTickets(review, choices(review)).ok).toBe(true)
  return result
}

describe('CSV and file handling', () => {
  it('round-trips UTF-8, BOM, whitespace, emoji, commas, quotes and multiline fields exactly', () => {
    const exchange = sampleExchange(now)
    const ticket = exchange.tickets[0]
    if (!ticket) throw new Error('fixture')
    ticket.title = '  مشكلة / Ошибка / Écran / 🔧  '
    ticket.description = '  Line one, "quoted"\nالسطر الثاني\r\nТретья строка / café  '
    const csv = serializeCsv(exchange)
    expect(csv.startsWith('\uFEFF')).toBe(true)
    const parsed = parseCsv(csv)
    const mapping = Object.fromEntries(csvFields.map((field) => [field, field]))
    const mapped = mapCsv(parsed, mapping)
    expect(mapped.records[0]).toMatchObject({ title: ticket.title, description: ticket.description })
    expect(mapped.dataset).toBe('live')
    expect(mapped.notesIncluded).toBe(true)
  })
  it.each(['=SUM(1,2)', '+cmd', '-10', '@external', '\t=1+1', '\n=1+1', '  =HYPERLINK("bad")', "'=already-literal"] )('protects spreadsheet cells without losing the original %s', (title) => {
    const exchange = sampleExchange(now)
    const ticket = exchange.tickets[0]
    if (!ticket) throw new Error('fixture')
    ticket.title = title
    const csv = serializeCsv(exchange)
    const parsed = parseCsv(csv)
    expect(parsed.rows[0]?.title).toBe(title)
    if (!title.startsWith("'")) expect(csv).toContain(`'${title.replaceAll('"', '""')}`)
  })
  it('supports explicit mapping of localized column names', () => {
    const parsed = parseCsv('Название,Автор,Описание\r\n"Ошибка, VPN",Анна,"Первая строка\nВторая строка"')
    expect(mapCsv(parsed, { title: 'Название', requesterName: 'Автор', description: 'Описание' }).records[0]).toEqual({ title: 'Ошибка, VPN', requesterName: 'Анна', description: 'Первая строка\nВторая строка' })
  })
  it.each(['a,a\n1,2', 'a,b\n1', 'a,b\n"unclosed,2', 'a,b\n1,2,3'])('rejects malformed CSV %s', (csv) => expect(() => parseCsv(csv)).toThrow('malformed'))
  it('rejects duplicate column mappings and mixed dataset markers', () => {
    expect(() => mapCsv(parseCsv('a,b\nx,y'), { title: 'a', description: 'a' })).toThrow('malformed')
    expect(() => mapCsv(parseCsv('_dataset,a\nlive,x\ndemo,y'), { title: 'a' })).toThrow('dataset_mismatch')
  })
  it('stops parsing and rejects excessive CSV rows instead of silently importing a truncated preview', () => {
    expect(() => parseCsv(`title\n${'example\n'.repeat(DATA_LIMITS.importRecords + 5)}`)).toThrow('limit')
  })
  it('does not infer formulas or execute imported HTML and script text', () => {
    const parsed = parseCsv('title,description\n"=1+1","<script>throw 1</script>"')
    expect(parsed.rows[0]).toEqual({ title: '=1+1', description: '<script>throw 1</script>' })
  })
  it('omits excluded notes and keeps optional cells empty', () => {
    const exchange = sampleExchange(now)
    exchange.options.includeNotes = false
    const parsed = parseCsv(serializeCsv(exchange))
    expect(parsed.headers).not.toContain('notes')
    expect(parsed.rows[0]?.archivedAt).toBe('')
  })
  it('creates a stable validation report', () => {
    expect(parseCsv(serializeIssues([{ row: 3, field: 'status', code: 'invalid_status' }])).rows[0]).toMatchObject({ row: '3', field: 'status', code: 'invalid_status' })
  })
  it('enforces size, encoding and extension limits without truncation', async () => {
    expect(() => parseJson(' '.repeat(DATA_LIMITS.fileBytes + 1))).toThrow('file_size')
    await expect(readLocalFile(new File(['{}'], 'data.exe'), ['json'])).rejects.toThrow('file_type')
    await expect(readLocalFile(new File([new Uint8Array([0xff, 0xfe])], 'data.csv'), ['csv'])).rejects.toThrow('encoding')
    await expect(readLocalFile(new File(['\uFEFF{}'], 'DATA.JSON'), ['json'])).resolves.toBe('{}')
  })
})

describe('runtime import validation and conflicts', () => {
  it('imports a complete JSON export with stable UUIDs, notes, whitespace and timestamps', () => {
    const { store } = imported()
    expect(store.getSnapshot().data.tickets[0]).toEqual(sampleExchange(now).tickets[0])
  })
  it('rejects newer schemas and restoration files in ticket import', () => {
    expect(() => parseTicketJson(JSON.stringify({ ...sampleExchange(now), schemaVersion: 2 }))).toThrow('schema')
    expect(() => parseTicketJson(JSON.stringify({ kind: 'helpdesk-backup', schemaVersion: 1 }))).toThrow('schema')
  })
  it.each([
    ['id', 'not-a-uuid', 'invalid_id'], ['id', 42, 'invalid_id'], ['status', 'closed', 'invalid_status'], ['priority', 'urgent', 'invalid_priority'],
    ['createdAt', '2026-02-30T12:00:00Z', 'invalid_date'], ['updatedAt', '2020-01-01T00:00:00Z', 'invalid_date'],
    ['title', '', 'required'], ['description', 'a'.repeat(DATA_LIMITS.description + 1), 'limit'], ['notes', [{ id: 'bad' }], 'malformed'],
  ])('reports invalid %s without dropping a row', (field, value, code) => {
    const incoming = document()
    const record = incoming.records[0]
    if (!record || typeof record !== 'object') throw new Error('fixture')
    Object.assign(record, { [field]: value })
    const { store } = setup()
    const review = prepareImport(incoming, store.getSnapshot().data)
    expect(review.rows).toHaveLength(1)
    expect(review.rows[0]?.issues.some((issue) => issue.code === code)).toBe(true)
    expect(store.importTickets(review, choices(review)).ok).toBe(false)
  })
  it('rejects rolled-over dates, timezone-free timestamps and invalid clock values', () => {
    for (const date of ['2026-02-30T12:00:00Z', '2026-01-01T24:00:00Z', '2026-01-01T12:60:00Z', '2026-01-01T12:00:00']) expect(isIsoDate(date)).toBe(false)
    expect(isIsoDate('2026-12-22T15:00:00+03:00')).toBe(true)
  })
  it('requires explicit handling of unknown catalogs and preserves exact custom labels', () => {
    const { store } = setup()
    const incoming = document()
    const source = incoming.records[0]
    Object.assign(source as object, { category: 'custom-test', departmentId: 'custom-team' })
    const data = store.getSnapshot().data
    expect(prepareImport(incoming, data).rows[0]?.issues.map((issue) => issue.code)).toEqual(['unknown_category', 'unknown_department'])
    const mappings = resolveDefinitions(incoming, data, { 'categories:custom-test': { target: '__create', label: '  متابعة / Suivi  ' }, 'departments:custom-team': { target: '__create', label: '  Équipe / فريق  ' } })
    const review = prepareImport(incoming, data, mappings)
    expect(review.rows[0]?.issues).toEqual([])
    expect(store.importTickets(review, choices(review)).ok).toBe(true)
    expect(store.getSnapshot().data.workspace?.customCategories[0]).toMatchObject({ id: 'custom-test', label: '  متابعة / Suivi  ' })
  })
  it('rejects duplicate identifiers inside a file and in nested notes', () => {
    const incoming = document()
    incoming.records.push(structuredClone(incoming.records[0]))
    const review = prepareImport(incoming, setup().store.getSnapshot().data)
    expect(review.rows.every((row) => row.issues.some((issue) => issue.code === 'duplicate_id'))).toBe(true)
  })
  it('rejects unsupported nested note fields instead of silently dropping them', () => {
    const incoming = document()
    const record = incoming.records[0] as { notes: object[] }
    Object.assign(record.notes[0] ?? {}, { unsupportedAnnotation: 'Must not disappear silently' })
    const review = prepareImport(incoming, setup().store.getSnapshot().data)
    expect(review.rows[0]?.issues).toContainEqual({ row: 1, field: 'notes', code: 'malformed' })
  })
  it('skips, clones or explicitly updates an existing ID without using titles for identity', () => {
    const { store } = imported()
    let review = prepareImport(document(), store.getSnapshot().data)
    expect(store.importTickets(review, choices(review)).ok).toBe(true)
    expect(store.getSnapshot().data.tickets).toHaveLength(1)
    review = prepareImport(document(), store.getSnapshot().data)
    const clone = store.importTickets(review, choices(review, { strategy: 'clone' }))
    expect(clone.ok && clone.value.added).toBe(1)
    const tickets = store.getSnapshot().data.tickets
    expect(tickets).toHaveLength(2)
    expect(tickets[0]?.id).not.toBe(tickets[1]?.id)
    expect(tickets[0]?.notes[0]?.id).not.toBe(tickets[1]?.notes[0]?.id)
    const changed = sampleExchange(now)
    if (!changed.tickets[0]) throw new Error('fixture')
    changed.tickets[0].title = '  Explicitly updated title  '
    review = prepareImport(document(changed), store.getSnapshot().data)
    expect(store.importTickets(review, choices(review, { strategy: 'update' })).ok).toBe(false)
    expect(store.importTickets(review, choices(review, { strategy: 'update', confirmUpdates: true })).ok).toBe(true)
    expect(store.getSnapshot().data.tickets[0]?.title).toBe('  Explicitly updated title  ')
  })
  it('keeps existing notes when an export excluded them', () => {
    const { store } = imported()
    const incoming = sampleExchange(now)
    incoming.options.includeNotes = false
    if (!incoming.tickets[0]) throw new Error('fixture')
    delete incoming.tickets[0].notes
    const review = prepareImport(document(incoming), store.getSnapshot().data)
    expect(store.importTickets(review, choices(review, { strategy: 'update', confirmUpdates: true })).ok).toBe(true)
    expect(store.getSnapshot().data.tickets[0]?.notes).toEqual(sampleExchange(now).tickets[0]?.notes)
  })
  it('does not overwrite a conflicting existing note', () => {
    const { store } = imported()
    const incoming = sampleExchange(now)
    if (!incoming.tickets[0]?.notes?.[0]) throw new Error('fixture')
    incoming.tickets[0].notes[0].text = 'Different untrusted note'
    const review = prepareImport(document(incoming), store.getSnapshot().data)
    expect(review.rows[0]?.issues.some((issue) => issue.code === 'note_conflict')).toBe(true)
    const cloned = store.importTickets(review, choices(review, { strategy: 'clone', reviewedRows: [1] }))
    expect(cloned.ok).toBe(true)
    expect(store.getSnapshot().data.tickets[0]?.notes[0]?.text).not.toBe('Different untrusted note')
    expect(store.getSnapshot().data.tickets[1]?.notes[0]?.text).toBe('Different untrusted note')
  })
  it('treats UUID letter case as the same identity without rewriting the original ID', () => {
    const { store } = setup()
    const exchange = sampleExchange(now)
    const ticket = exchange.tickets[0]
    if (!ticket) throw new Error('fixture')
    ticket.id = 'abcdefab-cdef-4abc-8def-abcdefabcdef'
    let review = prepareImport(document(exchange), store.getSnapshot().data)
    expect(store.importTickets(review, choices(review)).ok).toBe(true)
    ticket.id = ticket.id.toUpperCase()
    review = prepareImport(document(exchange), store.getSnapshot().data)
    expect(review.rows[0]?.existing).toBe(true)
    expect(store.importTickets(review, choices(review)).ok).toBe(true)
    expect(store.getSnapshot().data.tickets).toHaveLength(1)
    expect(store.getSnapshot().data.tickets[0]?.id).toBe('abcdefab-cdef-4abc-8def-abcdefabcdef')
  })
  it('blocks invalid files by default and imports only explicitly chosen valid rows', () => {
    const { store } = setup()
    const incoming = document()
    incoming.records.push({ title: 'Invalid record' })
    const review = prepareImport(incoming, store.getSnapshot().data)
    expect(store.importTickets(review, choices(review)).ok).toBe(false)
    const result = store.importTickets(review, choices(review, { validOnly: true }))
    expect(result.ok && result.value).toEqual({ added: 1, updated: 0, skipped: 0, invalid: 1 })
  })
  it('never crosses datasets without explicit consent and new identities', () => {
    const { store } = imported()
    const original = JSON.stringify(store.getSnapshot().data.tickets)
    store.setDataMode('demo')
    const review = prepareImport(document(), store.getSnapshot().data)
    expect(store.importTickets(review, choices(review)).ok).toBe(false)
    expect(store.importTickets(review, choices(review, { allowDatasetChange: true, strategy: 'clone' })).ok).toBe(true)
    expect(JSON.stringify(store.getSnapshot().data.tickets)).toBe(original)
    expect(store.getSnapshot().data.demoTickets.every((ticket) => ticket.origin === 'demo')).toBe(true)
  })
  it('rejects stale previews and oversized record collections', () => {
    const { store } = setup()
    const review = prepareImport(document(), store.getSnapshot().data)
    store.saveWorkspace({ organizationName: 'Changed', workspaceName: 'Support', templateId: 'it-services' })
    expect(store.importTickets(review, choices(review)).ok).toBe(false)
    expect(() => prepareImport({ ...document(), records: Array.from({ length: DATA_LIMITS.importRecords + 1 }, () => ({})) }, store.getSnapshot().data)).toThrow('limit')
  })
})

describe('transactional backups, bulk actions and catalogs', () => {
  it('makes a verified recovery backup before import and does not publish failed writes', () => {
    const { store, storage } = setup()
    const raw = storage.getItem(STORAGE_KEY)
    const review = prepareImport(document(), store.getSnapshot().data)
    storage.fail = 'main'
    expect(store.importTickets(review, choices(review)).ok).toBe(false)
    expect(storage.getItem(STORAGE_KEY)).toBe(raw)
    expect(store.getSnapshot().data.tickets).toEqual([])
    expect([...storage.entries].some(([key, value]) => key.startsWith(BACKUP_PREFIX) && value === raw)).toBe(true)
  })
  it('aborts on failed backup and rechecks stale storage after making a backup', () => {
    for (const mode of ['backup', 'stale'] as const) {
      const { store, storage } = setup()
      const raw = storage.getItem(STORAGE_KEY)
      const review = prepareImport(document(), store.getSnapshot().data)
      if (mode === 'backup') storage.fail = 'backup'
      else storage.staleOnBackup = true
      expect(store.importTickets(review, choices(review)).ok).toBe(false)
      expect(storage.getItem(STORAGE_KEY)).toBe(mode === 'backup' ? raw : 'external-change')
      expect(store.getSnapshot().data.tickets).toEqual([])
    }
  })
  it('rolls back an unverified write to the exact previous state', () => {
    const { store, storage } = setup()
    const raw = storage.getItem(STORAGE_KEY)
    const review = prepareImport(document(), store.getSnapshot().data)
    storage.corruptNextWrite = true
    expect(store.importTickets(review, choices(review)).ok).toBe(false)
    expect(storage.getItem(STORAGE_KEY)).toBe(raw)
  })
  it('rolls back an adapter that writes and then throws', () => {
    const { store, storage } = setup()
    const raw = storage.getItem(STORAGE_KEY)
    const review = prepareImport(document(), store.getSnapshot().data)
    storage.throwAfterWrite = true
    expect(store.importTickets(review, choices(review)).ok).toBe(false)
    expect(storage.getItem(STORAGE_KEY)).toBe(raw)
    expect(store.getSnapshot().data.tickets).toEqual([])
  })
  it('does not roll back over another writer discovered during readback verification', () => {
    const { store, storage } = setup()
    const external = JSON.stringify({ ...store.getSnapshot().data, revision: '90000000-0000-4000-8000-000000000009' })
    const review = prepareImport(document(), store.getSnapshot().data)
    storage.changeAfterWrite = external
    expect(store.importTickets(review, choices(review)).ok).toBe(false)
    expect(storage.getItem(STORAGE_KEY)).toBe(external)
    expect(store.getSnapshot().issue).toBe('conflict')
    expect(store.getSnapshot().locked).toBe(true)
  })
  it('round-trips full backups including both datasets, catalogs and allowlisted preferences', async () => {
    const { store } = imported()
    store.setDataMode('demo')
    store.saveCatalogDefinition('categories', '  Custom / مخصص  ', 'green')
    const data = store.getSnapshot().data
    const backup = await createBackup(data, { language: 'ar', theme: 'dark' }, now)
    expect(await parseBackup(JSON.stringify(backup))).toEqual(backup)
    const result = await store.restoreBackup(backup, data.revision)
    expect(result.ok).toBe(true)
    expect(store.getSnapshot().data.tickets).toEqual(data.tickets)
    expect(store.getSnapshot().data.demoTickets).toEqual(data.demoTickets)
    expect(store.getSnapshot().data.workspace).toEqual(data.workspace)
  })
  it('rejects damaged backups, newer schemas and unapproved preference keys', async () => {
    const backup = await createBackup(imported().store.getSnapshot().data, { language: 'fr' }, now)
    const changed = structuredClone(backup)
    if (!changed.data.workspace) throw new Error('fixture')
    changed.data.workspace.workspaceName = 'Tampered'
    await expect(parseBackup(JSON.stringify(changed))).rejects.toThrow('integrity')
    await expect(parseBackup(JSON.stringify({ ...backup, schemaVersion: 2 }))).rejects.toThrow('schema')
    await expect(createBackup(backup.data, { token: 'must-not-export' } as never)).rejects.toThrow('malformed')
  })
  it('preserves the current state when restoring hits quota or has a stale revision', async () => {
    const { store, storage } = imported()
    const raw = storage.getItem(STORAGE_KEY)
    const backup = await createBackup(store.getSnapshot().data, {}, now)
    storage.fail = 'main'
    expect((await store.restoreBackup(backup, store.getSnapshot().data.revision)).ok).toBe(false)
    expect(storage.getItem(STORAGE_KEY)).toBe(raw)
    storage.fail = null
    expect((await store.restoreBackup(backup, 'stale')).ok).toBe(false)
    expect(storage.getItem(STORAGE_KEY)).toBe(raw)
  })
  it('archives and restores without changing original content, notes or timestamps', () => {
    const { store } = imported()
    const data = store.getSnapshot().data
    const ticket = data.tickets[0]
    if (!ticket) throw new Error('fixture')
    const archived = applyBulkAction(data, [ticket.id], { kind: 'archive' }, now)
    expect(archived.tickets[0]).toEqual({ ...ticket, archivedAt: now })
    expect(ticketStatistics(archived.tickets).total).toBe(0)
    expect(applyBulkAction(archived, [ticket.id], { kind: 'restore' }).tickets[0]).toEqual(ticket)
  })
  it('applies bulk changes only to selected active-dataset UUIDs as one operation', () => {
    const { store, storage } = imported()
    const ticket = store.getSnapshot().data.tickets[0]
    if (!ticket) throw new Error('fixture')
    const revision = store.getSnapshot().data.revision
    const raw = storage.getItem(STORAGE_KEY)
    expect(store.bulkChange([ticket.id, 'missing'], { kind: 'status', value: 'resolved' }, revision).ok).toBe(false)
    expect(storage.getItem(STORAGE_KEY)).toBe(raw)
    expect(store.bulkChange([ticket.id], { kind: 'priority', value: 'low' }, revision).ok).toBe(true)
    expect(store.getSnapshot().data.tickets[0]?.priority).toBe('low')
    expect(store.bulkChange([ticket.id], { kind: 'archive' }, revision).ok).toBe(false)
    store.setDataMode('demo')
    expect(store.bulkChange([ticket.id], { kind: 'archive' }, store.getSnapshot().data.revision).ok).toBe(false)
  })
  it('preserves custom labels, rejects duplicate names and prevents archiving referenced definitions', () => {
    const data = imported().store.getSnapshot().data
    if (!data.workspace) throw new Error('fixture')
    const workspace = saveDefinition(data.workspace, 'categories', '  خاص / Personnalisé  ', 'green')
    const option = workspace.customCategories[0]
    if (!option) throw new Error('fixture')
    expect(option.label).toBe('  خاص / Personnalisé  ')
    expect(() => saveDefinition(workspace, 'categories', 'خاص / PERSONNALISÉ')).toThrow('catalog_duplicate')
    expect(() => saveDefinition(workspace, 'categories', '')).toThrow('catalog_name')
    const linked = data.tickets.map((ticket) => ({ ...ticket, category: option.id }))
    expect(definitionUsage(option, 'categories', linked)).toBe(1)
    expect(() => archiveDefinition(workspace, 'categories', option.id, true, linked)).toThrow('catalog_used')
    const archived = archiveDefinition(workspace, 'categories', option.id, true, [])
    expect(archived.customCategories[0]?.archived).toBe(true)
    expect(archiveDefinition(archived, 'categories', option.id, false, []).customCategories[0]?.archived).toBe(false)
  })
  it('keeps historical department text when renaming its linked definition', () => {
    const { store } = imported()
    const department = store.getSnapshot().data.tickets[0]?.department ?? ''
    store.saveCatalogDefinition('departments', department, 'blue')
    const id = store.getSnapshot().data.workspace?.customDepartments[0]?.id
    if (!id) throw new Error('fixture')
    const ticket = store.getSnapshot().data.tickets[0]
    if (!ticket) throw new Error('fixture')
    const legacy = { ...ticket }; delete legacy.departmentId
    const data = { ...store.getSnapshot().data, tickets: [legacy] }
    const storage = new MemoryStorage(); storage.entries.set(STORAGE_KEY, JSON.stringify(data))
    const reloaded = new HelpdeskStore(storage)
    expect(reloaded.saveCatalogDefinition('departments', 'Renamed team', 'blue', id).ok).toBe(true)
    expect(reloaded.getSnapshot().data.tickets[0]).toMatchObject({ department, departmentId: id, createdAt: ticket.createdAt, updatedAt: ticket.updatedAt })
  })
})

describe('AI readiness and privacy', () => {
  it('exports only the requested active dataset and never changes storage', () => {
    const { store, storage } = imported()
    const data = store.getSnapshot().data
    const raw = storage.getItem(STORAGE_KEY)
    const exchange = createTicketExchange(data, data.tickets, { excludePersonal: true, includeNotes: false }, now)
    expect(exchange.tickets[0]).not.toHaveProperty('requesterName')
    expect(exchange.tickets[0]).not.toHaveProperty('notes')
    expect(exchange.workspace).not.toHaveProperty('organizationName')
    expect(exchange.workspace).not.toHaveProperty('workspaceName')
    expect(storage.getItem(STORAGE_KEY)).toBe(raw)
    expect(() => createTicketExchange(data, [{ ...data.tickets[0], id: 'other' }] as never, { excludePersonal: false, includeNotes: true })).toThrow('dataset_mismatch')
  })
  it('preserves the selected/filter sort order without exporting caller-supplied field changes', () => {
    const { store } = imported()
    const review = prepareImport(document(), store.getSnapshot().data)
    store.importTickets(review, choices(review, { strategy: 'clone' }))
    const data = store.getSnapshot().data
    const records = [...data.tickets].reverse().map((ticket) => ({ ...ticket, title: 'Untrusted caller replacement' }))
    const result = createTicketExchange(data, records, { excludePersonal: false, includeNotes: true })
    expect(result.tickets.map((ticket) => ticket.id)).toEqual(records.map((ticket) => ticket.id))
    expect(result.tickets.every((ticket) => ticket.title !== 'Untrusted caller replacement')).toBe(true)
  })
  it('omits note authors but never claims free text has been anonymized', () => {
    const { store } = imported()
    const data = store.getSnapshot().data
    const exchange = createTicketExchange(data, data.tickets, { excludePersonal: true, includeNotes: true }, now)
    expect(exchange.tickets[0]?.notes?.[0]).not.toHaveProperty('author')
    expect(exchange.tickets[0]?.description).toBe(data.tickets[0]?.description)
    const input = createAiInput(exchange, 'ar')
    expect(isAiInput(input)).toBe(true)
    expect(input.preferredOutputLanguage).toBe('ar')
  })
  it('validates future results with mandatory human review and bounded suggestions', () => {
    const id = sampleExchange(now).tickets[0]?.id ?? ''
    const result = { kind: 'helpdesk-ai-results', schemaVersion: 1, generatedAt: now, results: [{ ticketId: id, suggestedPriority: 'medium', suggestedCategory: 'hardware', summary: 'Example fixture, not a generated result.', suggestedResponse: 'Please check the display cable.', possibleDuplicateTicketIds: [], confidence: .7, explanation: 'Human-authored schema example.', humanReviewRequired: true }] }
    expect(isAiResults(result, new Set([id]), new Set(['hardware']))).toBe(true)
    expect(isAiResults({ ...result, results: [{ ...result.results[0], humanReviewRequired: false }] })).toBe(false)
    expect(isAiResults({ ...result, results: [{ ...result.results[0], confidence: 1.1 }] })).toBe(false)
    expect(isAiResults({ ...result, results: [{ ...result.results[0], suggestedPriority: 'critical' }] })).toBe(false)
    expect(isAiResults(result, new Set())).toBe(false)
  })
  it('does not accept malformed AI inputs or unsupported result versions', () => {
    expect(isAiInput({})).toBe(false)
    expect(isAiResults({ kind: 'helpdesk-ai-results', schemaVersion: 2, generatedAt: now, results: [] })).toBe(false)
  })
})

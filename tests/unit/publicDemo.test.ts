import { describe, expect, it, vi } from 'vitest'
import { createPublicDemoStorage, PUBLIC_DEMO_KEY } from '../../src/services/publicDemoStorage'
import { createApiClient } from '../../src/services/apiClient'
import { BACKUP_PREFIX, LEGACY_KEY, STORAGE_KEY, emptyData, loadData, type StorageAdapter } from '../../src/services/persistence'
import { HelpdeskStore } from '../../src/services/helpdeskStore'
import { createProfessionalDemo } from '../../src/data/professionalDemo'
import { publicDemoAnalysis } from '../../src/domain/publicDemoAnalysis'
import { isAiAnalysisResponse } from '../../src/domain/aiAnalysis'
import { supportedLocales } from '../../src/types/locale'
import { createBackup } from '../../src/services/backupService'
import { createTicketExchange } from '../../src/domain/exportData'
import { configureWorkspace } from '../../src/domain/workspace'

const memoryStorage = () => {
  const entries = new Map<string, string>()
  const storage: StorageAdapter = {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => { entries.set(key, value) },
    removeItem: (key) => { entries.delete(key) },
  }
  return { entries, storage }
}

describe('public demo boundary', () => {
  it('does not read or overwrite working or legacy data, and exports only demo state', async () => {
    const { entries, storage } = memoryStorage()
    entries.set(STORAGE_KEY, 'private-working-state')
    entries.set(LEGACY_KEY, 'private-legacy-state')
    const publicStorage = createPublicDemoStorage(storage)
    expect(loadData(publicStorage).data.workspace).toBeNull()
    const store = new HelpdeskStore(publicStorage)
    const demo = await createProfessionalDemo('it-services', 'en')
    expect(store.saveWorkspace({ templateId: 'it-services', organizationName: 'Demo', workspaceName: 'Demo' }, 'demo', 'en', demo).ok).toBe(true)
    expect(store.getSnapshot().data.demoTickets).toHaveLength(20)
    expect(store.getSnapshot().data.tickets).toEqual([])
    expect(entries.get(STORAGE_KEY)).toBe('private-working-state')
    expect(entries.get(LEGACY_KEY)).toBe('private-legacy-state')
    const data = store.getSnapshot().data
    expect(JSON.stringify(data)).not.toContain('private-working-state')
    const exchange = createTicketExchange(data, data.demoTickets, { includeNotes: false, excludePersonal: false })
    const backup = await createBackup(data, { language: 'en', theme: 'light' })
    expect(exchange.dataset).toBe('demo')
    expect(exchange.tickets).toHaveLength(20)
    expect(exchange.tickets.every((ticket) => ticket.origin === 'demo')).toBe(true)
    expect(backup.data.tickets).toEqual([])
    expect(backup.data.demoTickets).toHaveLength(20)
    expect(entries.get(PUBLIC_DEMO_KEY)).toContain('demoTickets')
    expect(store.setDataMode('live').ok).toBe(false)
    expect(store.getSnapshot().data.dataMode).toBe('demo')
    const before = store.getSnapshot().data.demoTickets
    expect(store.resetDemo('ar', await createProfessionalDemo('it-services', 'ar', before), store.getSnapshot().data.revision).ok).toBe(true)
    expect(store.getSnapshot().data.tickets).toEqual([])
    expect(store.getSnapshot().data.demoTickets).toHaveLength(20)
    expect(entries.get(STORAGE_KEY)).toBe('private-working-state')
  })

  it('rejects valid live records on read and write, including a poisoned session record', async () => {
    const { entries, storage } = memoryStorage()
    const publicStorage = createPublicDemoStorage(storage)
    const invalid = { ...emptyData(), dataMode: 'live', tickets: [], workspace: null }
    publicStorage.setItem(STORAGE_KEY, JSON.stringify(invalid))
    const [sample] = await createProfessionalDemo('it-services', 'en')
    if (!sample) throw new Error('fixture')
    const withLive = { ...invalid, workspace: configureWorkspace({ templateId: 'it-services', organizationName: 'Working', workspaceName: 'Working' }),
      tickets: [{ ...sample, origin: 'user' as const }] }
    expect(() => publicStorage.setItem(STORAGE_KEY, JSON.stringify(withLive))).toThrow()
    expect(() => publicStorage.setItem(STORAGE_KEY, JSON.stringify({ ...withLive, dataMode: 'demo' }))).toThrow()
    entries.set(PUBLIC_DEMO_KEY, JSON.stringify(withLive))
    expect(loadData(publicStorage).issue).toBe('unavailable')
    expect(loadData(publicStorage).data.tickets).toEqual([])
  })

  it('keeps backup keys in a separate namespace and ignores unknown keys', () => {
    const { entries, storage } = memoryStorage()
    const publicStorage = createPublicDemoStorage(storage)
    publicStorage.setItem(`${BACKUP_PREFIX}one`, 'demo-only-backup')
    expect(entries.has(`${BACKUP_PREFIX}one`)).toBe(false)
    expect(publicStorage.getItem(`${BACKUP_PREFIX}one`)).toBe('demo-only-backup')
    expect(publicStorage.getItem(LEGACY_KEY)).toBeNull()
    expect(() => publicStorage.setItem(LEGACY_KEY, 'private')).toThrow()
  })

  it('blocks API transport completely in public mode', async () => {
    const transport = vi.fn<typeof fetch>()
    await expect(createApiClient(true, transport)('/api/ai/analyze')).rejects.toThrow('public_demo_api_disabled')
    expect(transport).not.toHaveBeenCalled()
  })

  for (const locale of supportedLocales) it(`returns valid, clearly simulated ${locale} analysis`, () => {
    const result = publicDemoAnalysis(locale)
    expect(isAiAnalysisResponse(result, new Set())).toBe(true)
    expect(result.mode).toBe('demo')
    expect(result.analysis.humanReviewRequired).toBe(true)
    expect(result.analysis.suggestedPriority).toBeUndefined()
    expect(result.analysis.suggestedCategory).toBeUndefined()
  })
})

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { ticketStatistics } from '../domain/tickets'
import { HelpdeskStore } from '../services/helpdeskStore'
import { browserStorage, LEGACY_KEY, STORAGE_KEY, type StorageAdapter } from '../services/persistence'

export const useTickets = (storage: StorageAdapter = browserStorage) => {
  const [store] = useState(() => new HelpdeskStore(storage))
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot)
  useEffect(() => {
    store.initialize()
    const onStorage = (event: StorageEvent) => {
      if (event.storageArea === window.localStorage && (event.key === STORAGE_KEY || event.key === LEGACY_KEY || event.key === null)) store.markConflict()
    }
    if (storage !== browserStorage) return
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [store, storage])
  const { data } = snapshot
  const tickets = data.dataMode === 'demo' ? data.demoTickets : data.tickets
  const stats = useMemo(() => ticketStatistics(tickets), [tickets])
  return {
    data, revision: data.revision,
    tickets, stats, workspace: data.workspace, dataMode: data.dataMode,
    allTickets: [...data.tickets, ...data.demoTickets],
    liveCount: data.tickets.length, demoCount: data.demoTickets.length,
    issue: snapshot.issue, locked: snapshot.locked, actionError: snapshot.actionError,
    addTicket: store.addTicket, deleteTicket: store.deleteTicket, changeStatus: store.changeStatus,
    updateTicket: store.updateTicket, addNote: store.addNote, resetDemo: store.resetDemo,
    saveWorkspace: store.saveWorkspace, setDataMode: store.setDataMode,
    retryStorage: store.reload, recoverStorage: store.recover, getRecoveryText: store.getRecoveryText,
    bulkChange: store.bulkChange, saveCatalogDefinition: store.saveCatalogDefinition,
    archiveCatalogDefinition: store.archiveCatalogDefinition, importTickets: store.importTickets, restoreBackup: store.restoreBackup,
  }
}

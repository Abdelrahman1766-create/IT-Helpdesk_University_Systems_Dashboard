import { isHelpdeskData } from '../domain/validation'
import { BACKUP_PREFIX, LEGACY_KEY, STORAGE_KEY, type StorageAdapter } from './persistence'

export const PUBLIC_DEMO_KEY = 'it-helpdesk:public-demo:v1'
export const PUBLIC_DEMO_BACKUP_PREFIX = 'it-helpdesk:public-demo:backup:'

export const createPublicDemoStorage = (storage: StorageAdapter): StorageAdapter => {
  const mappedKey = (key: string) => key === STORAGE_KEY ? PUBLIC_DEMO_KEY :
    key.startsWith(BACKUP_PREFIX) ? `${PUBLIC_DEMO_BACKUP_PREFIX}${key.slice(BACKUP_PREFIX.length)}` : null
  const validPublicState = (value: string) => {
    let parsed: unknown
    try { parsed = JSON.parse(value) } catch { return false }
    return isHelpdeskData(parsed) && parsed.tickets.length === 0 &&
      (parsed.workspace === null || parsed.dataMode === 'demo') &&
      parsed.demoTickets.every((ticket) => ticket.origin === 'demo')
  }
  return {
    getItem: (key) => {
      const target = mappedKey(key)
      if (key === LEGACY_KEY || !target) return null
      const value = storage.getItem(target)
      if (key === STORAGE_KEY && value !== null && !validPublicState(value)) throw new Error('public_demo_invalid_state')
      return value
    },
    setItem: (key, value) => {
      const target = mappedKey(key)
      if (!target) throw new Error('public_demo_storage_key')
      if (key === STORAGE_KEY && !validPublicState(value)) throw new Error('public_demo_invalid_state')
      storage.setItem(target, value)
    },
    removeItem: (key) => { const target = mappedKey(key); if (target) storage.removeItem?.(target) },
  }
}

export const publicDemoStorage = createPublicDemoStorage({
  getItem: (key) => window.sessionStorage.getItem(key),
  setItem: (key, value) => window.sessionStorage.setItem(key, value),
  removeItem: (key) => window.sessionStorage.removeItem(key),
})

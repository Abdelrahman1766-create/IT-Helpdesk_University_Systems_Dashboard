export const DATA_LIMITS = {
  fileBytes: 2 * 1024 * 1024,
  backupFileBytes: 8 * 1024 * 1024,
  importRecords: 2000,
  totalRecords: 2000,
  stateCharacters: 2 * 1024 * 1024,
  columns: 40,
  catalogEntries: 100,
  label: 120,
  shortText: 500,
  title: 1000,
  description: 10000,
  note: 5000,
  notesPerTicket: 100,
} as const

export type DataErrorCode = 'file_type' | 'file_size' | 'encoding' | 'malformed' | 'schema' | 'limit' |
  'required' | 'invalid_id' | 'invalid_date' | 'invalid_status' | 'invalid_priority' | 'unknown_category' |
  'unknown_department' | 'duplicate_id' | 'note_conflict' | 'dataset_mismatch' | 'no_records' | 'invalid_rows' |
  'integrity' | 'catalog_name' | 'catalog_duplicate' | 'catalog_used' | 'catalog_builtin' | 'stale_preview'

export class DataError extends Error {
  readonly code: DataErrorCode
  constructor(code: DataErrorCode) { super(code); this.code = code }
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export const isNeutralId = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(value)

export const isIsoDate = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/.test(value)) return false
  const parsed = new Date(value)
  if (!Number.isFinite(parsed.getTime())) return false
  const day = value.slice(0, 10)
  const localDay = new Date(`${day}T00:00:00.000Z`)
  return localDay.toISOString().slice(0, 10) === day
}

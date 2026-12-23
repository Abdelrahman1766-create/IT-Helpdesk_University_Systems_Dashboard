import Papa from 'papaparse'
import type { ColumnMapping, ImportDocument, ImportIssue, TicketExchange } from '../types/dataExchange'
import { DATA_LIMITS, DataError } from '../domain/dataLimits'

export const csvFields = ['id', 'reference', 'origin', 'requesterName', 'department', 'departmentId', 'title', 'category', 'priority', 'status', 'description', 'createdAt', 'updatedAt', 'notes', 'archivedAt'] as const
export interface CsvDocument { headers: string[]; rows: Record<string, string>[] }
// Leading control characters must not hide a spreadsheet formula.
// eslint-disable-next-line no-control-regex
const formula = /^[\s\u0000-\u001f]*[=+\-@\t\r\n]/

export const parseCsv = (text: string): CsvDocument => {
  if (new TextEncoder().encode(text).byteLength > DATA_LIMITS.fileBytes) throw new DataError('file_size')
  const parsed = Papa.parse<string[]>(text.replace(/^\uFEFF/, ''), { skipEmptyLines: true, dynamicTyping: false, preview: DATA_LIMITS.importRecords + 2 })
  if (parsed.meta.truncated) throw new DataError('limit')
  if (parsed.errors.length) throw new DataError('malformed')
  const [headers, ...records] = parsed.data
  if (!headers?.length || headers.length > DATA_LIMITS.columns || headers.some((header) => !header.trim()) || new Set(headers).size !== headers.length) throw new DataError('malformed')
  if (headers.some((header) => header.length > DATA_LIMITS.shortText)) throw new DataError('limit')
  if (!records.length) throw new DataError('no_records')
  if (records.length > DATA_LIMITS.importRecords) throw new DataError('limit')
  const rows = records.map((values) => {
    if (values.length !== headers.length) throw new DataError('malformed')
    const row = Object.fromEntries(headers.map((header, index) => [header, values[index] ?? '']))
    if (row._formula_escaped) {
      let escaped: unknown
      try { escaped = JSON.parse(row._formula_escaped) } catch { throw new DataError('malformed') }
      if (!Array.isArray(escaped) || escaped.length > headers.length || new Set(escaped).size !== escaped.length || !escaped.every((field: unknown) => typeof field === 'string' && headers.includes(field) && field !== '_formula_escaped')) throw new DataError('malformed')
      for (const field of escaped as string[]) {
        if (!row[field]?.startsWith("'")) throw new DataError('malformed')
        row[field] = row[field].slice(1)
      }
    }
    return row
  })
  return { headers, rows }
}

export const mapCsv = (document: CsvDocument, mapping: ColumnMapping): ImportDocument => {
  const sources = Object.values(mapping).filter(Boolean)
  if (sources.some((header) => !document.headers.includes(header)) || new Set(sources).size !== sources.length) throw new DataError('malformed')
  const modes = new Set(document.rows.map((row) => row._dataset).filter(Boolean))
  if (modes.size > 1 || [...modes].some((mode) => mode !== 'live' && mode !== 'demo')) throw new DataError('dataset_mismatch')
  const mode = [...modes][0]
  return {
    format: 'csv', dataset: mode === 'live' || mode === 'demo' ? mode : undefined,
    notesIncluded: Boolean(mapping.notes), categories: [], departments: [],
    records: document.rows.map((row) => Object.fromEntries(csvFields.flatMap((field) => {
      const source = mapping[field]
      return source ? [[field, row[source] ?? '']] : []
    }))),
  }
}

export const serializeCsv = (exchange: TicketExchange): string => {
  const fields = csvFields.filter((field) => field !== 'notes' || exchange.options.includeNotes)
  const rows = exchange.tickets.map((ticket) => {
    const escaped: string[] = []
    const cells = fields.map((field) => {
      const value = field === 'notes' ? JSON.stringify(ticket.notes ?? []) : String(ticket[field] ?? '')
      if (formula.test(value)) { escaped.push(field); return `'${value}` }
      return value
    })
    return [exchange.dataset, ...cells, JSON.stringify(escaped)]
  })
  return '\uFEFF' + Papa.unparse({ fields: ['_dataset', ...fields, '_formula_escaped'], data: rows }, { newline: '\r\n', quotes: true })
}

export const serializeIssues = (issues: readonly ImportIssue[]) => '\uFEFF' + Papa.unparse(issues.map((issue) => ({ row: issue.row, field: issue.field, code: issue.code })), { columns: ['row', 'field', 'code'], quotes: true, escapeFormulae: true, newline: '\r\n' })

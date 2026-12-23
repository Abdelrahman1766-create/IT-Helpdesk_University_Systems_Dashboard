import type { ImportChoices, ImportReview, ImportSummary } from '../types/dataExchange'
import type { HelpdeskData } from '../types/workspace'
import type { Ticket } from '../types/ticket'
import { DATA_LIMITS, DataError } from './dataLimits'
import { newId, uniqueId, uuidKey } from './tickets'
import { isHelpdeskData } from './validation'
import { importIssuesFor } from './importValidation'

export const applyImport = (data: HelpdeskData, review: ImportReview, choices: ImportChoices): { data: HelpdeskData; summary: ImportSummary } => {
  if (!data.workspace || review.revision !== data.revision || review.dataset !== data.dataMode) throw new DataError('stale_preview')
  if (review.sourceDataset && review.sourceDataset !== data.dataMode && !choices.allowDatasetChange) throw new DataError('dataset_mismatch')
  const invalid = review.rows.filter((row) => importIssuesFor(row, choices.strategy).length > 0)
  if (invalid.length && !choices.validOnly) throw new DataError('invalid_rows')
  if (new Set(choices.reviewedRows).size !== choices.reviewedRows.length || choices.reviewedRows.some((id) => !review.rows.some((row) => row.row === id && !importIssuesFor(row, choices.strategy).length))) throw new DataError('invalid_rows')
  const rows = review.rows.filter((row) => choices.reviewedRows.includes(row.row) && row.ticket && !importIssuesFor(row, choices.strategy).length)
  if (!rows.length) throw new DataError('no_records')
  if (!['skip', 'clone', 'update'].includes(choices.strategy)) throw new DataError('malformed')
  if (rows.some((row) => row.otherDataset) && !(choices.strategy === 'clone' && choices.allowDatasetChange)) throw new DataError('dataset_mismatch')
  if (choices.strategy === 'update' && rows.some((row) => row.existing) && !choices.confirmUpdates) throw new DataError('required')
  const key = data.dataMode === 'live' ? 'tickets' : 'demoTickets'
  const tickets = [...data[key]]
  const used = new Set([...data.tickets, ...data.demoTickets].flatMap((ticket) => [ticket.id, ...ticket.notes.map((note) => note.id)]).map(uuidKey))
  const summary: ImportSummary = { added: 0, updated: 0, skipped: review.rows.length - rows.length - invalid.length, invalid: invalid.length }
  for (const row of rows) {
    if (!row.ticket) continue
    const incoming = row.ticket
    const index = tickets.findIndex((ticket) => uuidKey(ticket.id) === uuidKey(incoming.id))
    if (index >= 0 && choices.strategy === 'skip') { summary.skipped += 1; continue }
    if (index >= 0 && choices.strategy === 'update') {
      const previous = tickets[index]
      if (!previous) throw new DataError('stale_preview')
      const notes = review.notesIncluded ? [...previous.notes, ...incoming.notes.filter((note) => !previous.notes.some((item) => uuidKey(item.id) === uuidKey(note.id)))] : previous.notes
      if (Date.parse(incoming.updatedAt) < Date.parse(previous.createdAt)) throw new DataError('invalid_date')
      tickets[index] = { ...incoming, id: previous.id, origin: previous.origin, createdAt: previous.createdAt, notes }
      summary.updated += 1
      continue
    }
    let ticket: Ticket = incoming
    if (index >= 0 || choices.strategy === 'clone') {
      const id = uniqueId(used); used.add(id)
      ticket = { ...incoming, id, reference: `TCK-${id.replaceAll('-', '').slice(0, 8).toUpperCase()}`, notes: incoming.notes.map((note) => { const noteId = uniqueId(used); used.add(noteId); return { ...note, id: noteId } }) }
    } else for (const id of [ticket.id, ...ticket.notes.map((note) => note.id)]) {
      if (used.has(uuidKey(id))) throw new DataError('duplicate_id')
      used.add(uuidKey(id))
    }
    tickets.push(ticket)
    summary.added += 1
  }
  const next: HelpdeskData = { ...data, revision: newId(), workspace: { ...data.workspace, customCategories: review.categories, customDepartments: review.departments }, [key]: tickets }
  if (next.tickets.length + next.demoTickets.length > DATA_LIMITS.totalRecords || JSON.stringify(next).length > DATA_LIMITS.stateCharacters) throw new DataError('limit')
  if (!isHelpdeskData(next)) throw new DataError('malformed')
  return { data: next, summary }
}

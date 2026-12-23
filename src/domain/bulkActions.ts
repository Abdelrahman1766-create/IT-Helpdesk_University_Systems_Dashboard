import type { Ticket, TicketPriority, TicketStatus } from '../types/ticket'
import type { HelpdeskData } from '../types/workspace'
import { categoryIdsFor } from './workspace'
import { builtInIds } from './catalogManagement'
import { DataError } from './dataLimits'
import { isTicketPriority, isTicketStatus } from './tickets'

export type BulkAction = { kind: 'status'; value: TicketStatus } | { kind: 'priority'; value: TicketPriority } |
  { kind: 'category'; value: string } | { kind: 'department'; value: string; label: string } | { kind: 'archive' } | { kind: 'restore' }

export const applyBulkAction = (data: HelpdeskData, ids: readonly string[], action: BulkAction, now = new Date().toISOString()): HelpdeskData => {
  if (!data.workspace || !ids.length || new Set(ids).size !== ids.length) throw new DataError('no_records')
  const key = data.dataMode === 'live' ? 'tickets' : 'demoTickets'
  const selected = new Set(ids)
  if (data[key].filter((ticket) => selected.has(ticket.id)).length !== ids.length) throw new DataError('stale_preview')
  if (action.kind === 'status' && !isTicketStatus(action.value)) throw new DataError('invalid_status')
  if (action.kind === 'priority' && !isTicketPriority(action.value)) throw new DataError('invalid_priority')
  if (action.kind === 'category' && (!categoryIdsFor(data.workspace, [...data.tickets, ...data.demoTickets]).includes(action.value) || data.workspace.customCategories.some((item) => item.id === action.value && item.archived))) throw new DataError('unknown_category')
  if (action.kind === 'department' && (![...builtInIds('departments'), ...data.workspace.customDepartments.filter((item) => !item.archived).map((item) => item.id)].includes(action.value) || !action.label.trim())) throw new DataError('unknown_department')
  const tickets = data[key].map((ticket): Ticket => {
    if (!selected.has(ticket.id)) return ticket
    if (action.kind === 'archive') return ticket.archivedAt ? ticket : { ...ticket, archivedAt: now }
    if (action.kind === 'restore') { const { archivedAt: _archivedAt, ...rest } = ticket; return rest }
    if (action.kind === 'department') return { ...ticket, department: action.label, departmentId: action.value, updatedAt: now }
    return { ...ticket, [action.kind]: action.value, updatedAt: now }
  })
  return { ...data, [key]: tickets }
}

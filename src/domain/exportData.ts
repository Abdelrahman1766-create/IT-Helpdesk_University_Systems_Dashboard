import type { Ticket } from '../types/ticket'
import type { ExportOptions, ExchangeDefinition, ExchangeTicket, TicketExchange } from '../types/dataExchange'
import type { HelpdeskData } from '../types/workspace'
import { DataError } from './dataLimits'
import { builtInIds } from './catalogManagement'

export const exchangeTicket = (ticket: Ticket, options: ExportOptions): ExchangeTicket => ({
  id: ticket.id, reference: ticket.reference, origin: ticket.origin,
  title: ticket.title, description: ticket.description, department: ticket.department,
  ...(ticket.departmentId === undefined ? {} : { departmentId: ticket.departmentId }),
  category: ticket.category, priority: ticket.priority, status: ticket.status,
  createdAt: ticket.createdAt, updatedAt: ticket.updatedAt,
  ...(ticket.archivedAt === undefined ? {} : { archivedAt: ticket.archivedAt }),
  ...(options.excludePersonal ? {} : { requesterName: ticket.requesterName }),
  ...(options.includeNotes ? { notes: ticket.notes.map((note) => ({
    id: note.id, text: note.text, createdAt: note.createdAt,
    ...(options.excludePersonal ? {} : { author: note.author }),
  })) } : {}),
})

export const createTicketExchange = (data: HelpdeskData, tickets: readonly Ticket[], options: ExportOptions, now = new Date().toISOString()): TicketExchange => {
  if (!data.workspace) throw new DataError('required')
  const active = data.dataMode === 'live' ? data.tickets : data.demoTickets
  const selected = new Set(tickets.map((ticket) => ticket.id))
  if (selected.size !== tickets.length) throw new DataError('duplicate_id')
  const byId = new Map(active.map((ticket) => [ticket.id, ticket]))
  const records = tickets.map((ticket) => {
    const stored = byId.get(ticket.id)
    if (!stored) throw new DataError('dataset_mismatch')
    return stored
  })
  const workspace = data.workspace
  const categoryIds = new Set(records.map((ticket) => ticket.category))
  const departmentIds = new Set(records.flatMap((ticket) => ticket.departmentId ? [ticket.departmentId] : []))
  const definitions = (kind: 'categories' | 'departments', ids: Set<string>): ExchangeDefinition[] => {
    const custom = workspace[kind === 'categories' ? 'customCategories' : 'customDepartments']
    const builtIn = builtInIds(kind)
    return [...ids].map((id) => custom.find((item) => item.id === id) ?? (builtIn.includes(id) ? { id } : { id, label: id }))
  }
  return {
    kind: 'helpdesk-tickets', schemaVersion: 1, exportedAt: now, dataset: data.dataMode,
    workspace: { templateId: workspace.templateId, ...(options.excludePersonal ? {} : { organizationName: workspace.organizationName, workspaceName: workspace.workspaceName }) },
    options: { ...options }, categories: definitions('categories', categoryIds), departments: definitions('departments', departmentIds),
    tickets: records.map((ticket) => exchangeTicket(ticket, options)),
  }
}

export const dataFilename = (kind: 'tickets' | 'backup' | 'ai-input' | 'import-errors', extension: 'json' | 'csv', now = new Date().toISOString()) =>
  `helpdesk-${kind}-${now.slice(0, 10)}.${extension}`

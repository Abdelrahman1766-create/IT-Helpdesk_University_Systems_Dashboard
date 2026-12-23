import type { LegacyTicket, Ticket } from '../types/ticket'
import type { CustomOption, HelpdeskData, WorkspaceConfig } from '../types/workspace'
import { isTicketPriority, isTicketStatus, uuidPattern } from './tickets'
import { isTemplateId, workspaceTemplates } from './workspace'

const record = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const text = (value: unknown): value is string => typeof value === 'string'
const date = (value: unknown): value is string => text(value) && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value))
const neutralId = (value: unknown): value is string => text(value) && /^[a-z][a-z0-9-]{0,63}$/.test(value)

const validOptions = (value: unknown): value is CustomOption[] => Array.isArray(value) &&
  value.every((item: unknown) => record(item) && neutralId(item.id) && text(item.label) && item.label.trim().length > 0 && item.label.length <= 120 &&
    (item.archived === undefined || typeof item.archived === 'boolean') &&
    (item.color === undefined || ['blue', 'green', 'amber', 'red', 'violet', 'neutral'].includes(String(item.color)))) &&
  new Set(value.map((item: CustomOption) => item.id)).size === value.length

export const isWorkspace = (value: unknown): value is WorkspaceConfig => record(value) &&
  text(value.organizationName) && value.organizationName.trim().length >= 2 && value.organizationName.length <= 100 &&
  text(value.workspaceName) && value.workspaceName.trim().length >= 2 && value.workspaceName.length <= 100 &&
  isTemplateId(value.templateId) && validOptions(value.customCategories) && validOptions(value.customDepartments)

export const isLegacyTicket = (value: unknown): value is LegacyTicket => {
  if (!record(value) || !text(value.id) || !value.id.trim() || !text(value.requesterName) ||
    !text(value.department) || !text(value.title) || !text(value.description) || !neutralId(value.category) ||
    !isTicketPriority(value.priority) || !isTicketStatus(value.status) || !date(value.createdAt) || !date(value.updatedAt) || !Array.isArray(value.notes)) return false
  return value.notes.every((note: unknown) => record(note) && text(note.id) && note.id.length > 0 &&
    text(note.author) && text(note.text) && date(note.createdAt))
}

export const isTicket = (value: unknown): value is Ticket => {
  if (!record(value) || !text(value.reference) || !value.reference.trim() ||
    !(value.origin === 'user' || value.origin === 'demo' || value.origin === 'legacy')) return false
  return isLegacyTicket(value) && uuidPattern.test(value.id) && value.notes.every((note) => uuidPattern.test(note.id)) &&
    (value.departmentId === undefined || neutralId(value.departmentId)) &&
    (value.archivedAt === undefined || date(value.archivedAt))
}

export const isHelpdeskData = (value: unknown): value is HelpdeskData => {
  if (!record(value) || value.schemaVersion !== 1 || !text(value.revision) || !uuidPattern.test(value.revision) ||
    !(value.workspace === null || isWorkspace(value.workspace)) ||
    !(value.dataMode === 'live' || value.dataMode === 'demo') || !Array.isArray(value.tickets) || !Array.isArray(value.demoTickets) ||
    !value.tickets.every(isTicket) || !value.demoTickets.every(isTicket)) return false
  const all = [...value.tickets, ...value.demoTickets] as Ticket[]
  const ids = all.flatMap((ticket) => [ticket.id, ...ticket.notes.map((note) => note.id)])
  if (new Set(ids).size !== ids.length) return false
  if (value.tickets.some((ticket: Ticket) => ticket.origin === 'demo') || value.demoTickets.some((ticket: Ticket) => ticket.origin !== 'demo')) return false
  if (value.workspace !== null) {
    const departmentIds = new Set([...workspaceTemplates.flatMap((template) => [...template.departmentIds]), ...value.workspace.customDepartments.map((item) => item.id)])
    if (all.some((ticket) => ticket.departmentId !== undefined && !departmentIds.has(ticket.departmentId))) return false
  }
  return value.workspace !== null || all.length === 0
}

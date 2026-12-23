import type { Ticket, TicketFormValues, TicketOrigin, TicketPriority, TicketStatus } from '../types/ticket'

export const statuses: readonly TicketStatus[] = ['open', 'in-progress', 'resolved']
export const priorities: readonly TicketPriority[] = ['low', 'medium', 'high']
export const isTicketStatus = (value: unknown): value is TicketStatus => statuses.some((item) => item === value)
export const isTicketPriority = (value: unknown): value is TicketPriority => priorities.some((item) => item === value)

export type ValidationCode = 'required' | 'too_short' | 'too_long' | 'invalid_option'
export type TicketErrors = Partial<Record<keyof TicketFormValues, ValidationCode>>

export const validateTicket = (values: TicketFormValues, categories: readonly string[]): TicketErrors => {
  const errors: TicketErrors = {}
  const limits = { requesterName: [2, 120], department: [2, 120], title: [5, 90], description: [12, 10000] } as const
  for (const field of Object.keys(limits) as Array<keyof typeof limits>) {
    const text = typeof values[field] === 'string' ? values[field].trim() : ''
    const [min, max] = limits[field]
    if (!text) errors[field] = 'required'
    else if (text.length < min) errors[field] = 'too_short'
    else if (text.length > max) errors[field] = 'too_long'
  }
  if (!categories.includes(values.category)) errors.category = 'invalid_option'
  if (!isTicketPriority(values.priority)) errors.priority = 'invalid_option'
  if (!isTicketStatus(values.status)) errors.status = 'invalid_option'
  return errors
}

export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
export const uuidKey = (id: string) => id.toLowerCase()
export type IdFactory = () => string
export const newId: IdFactory = () => crypto.randomUUID()

export const uniqueId = (used: ReadonlySet<string>, factory: IdFactory = newId): string => {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const id = factory()
    if (uuidPattern.test(id) && !used.has(id)) return id
  }
  throw new Error('duplicate_id')
}

export const createTicket = (
  values: TicketFormValues,
  existing: readonly Ticket[],
  categories: readonly string[],
  origin: TicketOrigin = 'user',
  factory: IdFactory = newId,
  now = new Date().toISOString(),
): Ticket => {
  if (Object.keys(validateTicket(values, categories)).length) throw new Error('invalid_ticket')
  const used = new Set(existing.flatMap((ticket) => [ticket.id, ...ticket.notes.map((note) => note.id)]))
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const id = uniqueId(used, factory)
    const reference = `TCK-${id.replaceAll('-', '').slice(0, 8).toUpperCase()}`
    if (existing.some((ticket) => ticket.reference === reference)) {
      used.add(id)
      continue
    }
    return {
      ...values, id, reference, origin,
      createdAt: now, updatedAt: now, notes: [],
    }
  }
  throw new Error('duplicate_id')
}

export const updateTicket = (
  tickets: readonly Ticket[], id: string, patch: Partial<TicketFormValues>, categories: readonly string[],
  now = new Date().toISOString(),
): Ticket[] => {
  if (!tickets.some((ticket) => ticket.id === id)) throw new Error('ticket_not_found')
  return tickets.map((ticket) => {
    if (ticket.id !== id) return ticket
    const values: TicketFormValues = {
      requesterName: patch.requesterName ?? ticket.requesterName,
      department: patch.department ?? ticket.department,
      ...(patch.departmentId === undefined && ticket.departmentId === undefined ? {} : { departmentId: patch.departmentId ?? ticket.departmentId }),
      title: patch.title ?? ticket.title,
      description: patch.description ?? ticket.description,
      category: patch.category ?? ticket.category,
      priority: patch.priority ?? ticket.priority,
      status: patch.status ?? ticket.status,
    }
    if (Object.keys(validateTicket(values, categories)).length) throw new Error('invalid_ticket')
    return { ...ticket, ...values, updatedAt: now }
  })
}

export const changeTicketStatus = (tickets: readonly Ticket[], id: string, status: TicketStatus, now = new Date().toISOString()) => {
  if (!isTicketStatus(status)) throw new Error('invalid_status')
  if (!tickets.some((ticket) => ticket.id === id)) throw new Error('ticket_not_found')
  return tickets.map((ticket) => ticket.id === id ? { ...ticket, status, updatedAt: now } : ticket)
}

export const addTicketNote = (tickets: readonly Ticket[], id: string, text: string, author: string, factory: IdFactory = newId, now = new Date().toISOString()) => {
  if (!text.trim() || text.trim().length > 5000 || !author.trim()) throw new Error('invalid_note')
  if (!tickets.some((ticket) => ticket.id === id)) throw new Error('ticket_not_found')
  const note = { id: uniqueId(new Set(tickets.flatMap((ticket) => [ticket.id, ...ticket.notes.map((item) => item.id)])), factory), author, text, createdAt: now }
  return tickets.map((ticket) => ticket.id === id ? { ...ticket, notes: [note, ...ticket.notes], updatedAt: now } : ticket)
}

export interface TicketFilters {
  query: string
  status: TicketStatus | 'all'
  priority: TicketPriority | 'all'
  sortOrder: 'newest' | 'oldest'
  archive?: 'active' | 'archived' | 'all'
}

export const selectTickets = (tickets: readonly Ticket[], filters: TicketFilters): Ticket[] => {
  const query = filters.query.trim().toLocaleLowerCase().normalize('NFC')
  return tickets.filter((ticket) =>
    (filters.archive === 'all' || (filters.archive === 'archived' ? Boolean(ticket.archivedAt) : !ticket.archivedAt)) &&
    [ticket.title, ticket.requesterName, ticket.department, ticket.reference].some((text) => text.toLocaleLowerCase().normalize('NFC').includes(query)) &&
    (filters.status === 'all' || ticket.status === filters.status) &&
    (filters.priority === 'all' || ticket.priority === filters.priority),
  ).sort((a, b) => {
    const difference = Date.parse(a.createdAt) - Date.parse(b.createdAt)
    return filters.sortOrder === 'newest' ? -difference : difference
  })
}

export const ticketStatistics = (allTickets: readonly Ticket[]) => {
  const tickets = allTickets.filter((ticket) => !ticket.archivedAt)
  return ({
  total: tickets.length,
  open: tickets.filter((ticket) => ticket.status === 'open').length,
  inProgress: tickets.filter((ticket) => ticket.status === 'in-progress').length,
  resolved: tickets.filter((ticket) => ticket.status === 'resolved').length,
  high: tickets.filter((ticket) => ticket.priority === 'high' && ticket.status !== 'resolved').length,
  })
}

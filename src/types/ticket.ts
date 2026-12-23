export type TicketStatus = 'open' | 'in-progress' | 'resolved'

export type TicketPriority = 'low' | 'medium' | 'high'

export type TicketCategory = string

export type TicketOrigin = 'user' | 'demo' | 'legacy'

export interface TicketNote {
  id: string
  author: string
  text: string
  createdAt: string
}

export interface Ticket {
  id: string
  reference: string
  origin: TicketOrigin
  requesterName: string
  department: string
  departmentId?: string
  archivedAt?: string
  title: string
  category: TicketCategory
  priority: TicketPriority
  status: TicketStatus
  description: string
  createdAt: string
  updatedAt: string
  notes: TicketNote[]
}

export type LegacyTicket = Omit<Ticket, 'reference' | 'origin'>

export interface TicketFormValues {
  requesterName: string
  department: string
  departmentId?: string
  title: string
  category: TicketCategory
  priority: TicketPriority
  status: TicketStatus
  description: string
}

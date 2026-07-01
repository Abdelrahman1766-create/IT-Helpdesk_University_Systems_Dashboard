export type TicketStatus = 'open' | 'in-progress' | 'resolved'

export type TicketPriority = 'low' | 'medium' | 'high'

export type TicketCategory =
  | 'hardware'
  | 'software'
  | 'network'
  | 'access'
  | 'system-development'
  | 'other'

export interface TicketNote {
  id: string
  author: string
  text: string
  createdAt: string
}

export interface Ticket {
  id: string
  requesterName: string
  department: string
  title: string
  category: TicketCategory
  priority: TicketPriority
  status: TicketStatus
  description: string
  createdAt: string
  updatedAt: string
  notes: TicketNote[]
}

export interface TicketFormValues {
  requesterName: string
  department: string
  title: string
  category: TicketCategory
  priority: TicketPriority
  status: TicketStatus
  description: string
}

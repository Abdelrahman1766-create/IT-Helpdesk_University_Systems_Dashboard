import { mockTickets } from '../data/mockTickets'
import type { Ticket, TicketFormValues, TicketNote, TicketStatus } from '../types/ticket'

const TICKETS_KEY = 'it-helpdesk:tickets'
const THEME_KEY = 'it-helpdesk:theme'

export type AppTheme = 'light' | 'dark'

const readJson = <T,>(key: string, fallback: T): T => {
  try {
    const stored = localStorage.getItem(key)
    return stored ? (JSON.parse(stored) as T) : fallback
  } catch {
    return fallback
  }
}

const writeJson = <T,>(key: string, value: T) => {
  localStorage.setItem(key, JSON.stringify(value))
}

export const getStoredTickets = (): Ticket[] => {
  if (localStorage.getItem(TICKETS_KEY) === null) {
    writeJson(TICKETS_KEY, mockTickets)
    return mockTickets
  }

  return readJson<Ticket[]>(TICKETS_KEY, [])
}

export const saveStoredTickets = (tickets: Ticket[]) => {
  writeJson(TICKETS_KEY, tickets)
}

export const createTicket = (values: TicketFormValues): Ticket => {
  const now = new Date().toISOString()
  const id = `TCK-${Date.now().toString().slice(-6)}`

  return {
    id,
    ...values,
    requesterName: values.requesterName.trim(),
    department: values.department.trim(),
    title: values.title.trim(),
    description: values.description.trim(),
    createdAt: now,
    updatedAt: now,
    notes: [],
  }
}

export const updateTicketStatus = (
  tickets: Ticket[],
  ticketId: string,
  status: TicketStatus,
) =>
  tickets.map((ticket) =>
    ticket.id === ticketId
      ? { ...ticket, status, updatedAt: new Date().toISOString() }
      : ticket,
  )

export const addTicketNote = (tickets: Ticket[], ticketId: string, text: string) => {
  const note: TicketNote = {
    id: `NOTE-${Date.now()}`,
    author: 'Оператор',
    text,
    createdAt: new Date().toISOString(),
  }

  return tickets.map((ticket) =>
    ticket.id === ticketId
      ? {
          ...ticket,
          notes: [note, ...ticket.notes],
          updatedAt: note.createdAt,
        }
      : ticket,
  )
}

export const getStoredTheme = (): AppTheme => {
  const stored = localStorage.getItem(THEME_KEY)
  return stored === 'dark' || stored === 'light' ? stored : 'light'
}

export const saveStoredTheme = (theme: AppTheme) => {
  localStorage.setItem(THEME_KEY, theme)
}

export const getMockTickets = () => mockTickets

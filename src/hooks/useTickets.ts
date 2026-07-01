import { useEffect, useMemo, useState } from 'react'
import type { Ticket, TicketFormValues, TicketStatus } from '../types/ticket'
import {
  addTicketNote,
  createTicket,
  getMockTickets,
  getStoredTickets,
  saveStoredTickets,
  updateTicketStatus,
} from '../utils/storage'

export const useTickets = () => {
  const [tickets, setTickets] = useState<Ticket[]>(() => getStoredTickets())

  useEffect(() => {
    saveStoredTickets(tickets)
  }, [tickets])

  const stats = useMemo(
    () => ({
      total: tickets.length,
      open: tickets.filter((ticket) => ticket.status === 'open').length,
      inProgress: tickets.filter((ticket) => ticket.status === 'in-progress').length,
      resolved: tickets.filter((ticket) => ticket.status === 'resolved').length,
      high: tickets.filter((ticket) => ticket.priority === 'high').length,
    }),
    [tickets],
  )

  const addTicket = (values: TicketFormValues) => {
    const ticket = createTicket(values)
    setTickets((current) => [ticket, ...current])
    return ticket
  }

  const deleteTicket = (ticketId: string) => {
    setTickets((current) => current.filter((ticket) => ticket.id !== ticketId))
  }

  const changeStatus = (ticketId: string, status: TicketStatus) => {
    setTickets((current) => updateTicketStatus(current, ticketId, status))
  }

  const addNote = (ticketId: string, text: string) => {
    setTickets((current) => addTicketNote(current, ticketId, text))
  }

  const resetTickets = () => {
    setTickets(getMockTickets())
  }

  return {
    tickets,
    stats,
    addTicket,
    deleteTicket,
    changeStatus,
    addNote,
    resetTickets,
  }
}

import { createContext } from 'react'
import type { useTickets } from '../hooks/useTickets'

export type TicketStore = ReturnType<typeof useTickets>

export const TicketStoreContext = createContext<TicketStore | null>(null)

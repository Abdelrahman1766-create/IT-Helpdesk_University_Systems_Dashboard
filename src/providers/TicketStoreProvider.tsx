import type { ReactNode } from 'react'
import { useTickets } from '../hooks/useTickets'
import { TicketStoreContext } from './ticketStoreContext'

export const TicketStoreProvider = ({ children }: { children: ReactNode }) => {
  const store = useTickets()

  return (
    <TicketStoreContext.Provider value={store}>{children}</TicketStoreContext.Provider>
  )
}

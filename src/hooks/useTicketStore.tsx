import { useContext } from 'react'
import { TicketStoreContext } from '../providers/ticketStoreContext'

export const useTicketStore = () => {
  const store = useContext(TicketStoreContext)

  if (!store) {
    throw new Error('useTicketStore must be used inside TicketStoreProvider')
  }

  return store
}

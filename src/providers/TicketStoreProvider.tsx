import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTickets } from '../hooks/useTickets'
import { TicketStoreContext } from './ticketStoreContext'
import { useLocale } from '../hooks/useLocale'
import { isPublicDemo } from '../config/publicDemo'
import { browserStorage } from '../services/persistence'
import { publicDemoStorage } from '../services/publicDemoStorage'
import { createProfessionalDemo } from '../data/professionalDemo'

export const TicketStoreProvider = ({ children }: { children: ReactNode }) => {
  const store = useTickets(isPublicDemo ? publicDemoStorage : browserStorage)
  const { locale, t } = useLocale()
  const started = useRef(false)
  const [seeding, setSeeding] = useState(isPublicDemo && !store.workspace && !store.locked)
  useEffect(() => {
    if (!isPublicDemo || started.current || store.workspace || store.locked) return
    started.current = true
    void createProfessionalDemo('it-services', locale, []).then((demo) => {
      store.saveWorkspace({ templateId: 'it-services', organizationName: t('workspace.demoOrganization'), workspaceName: t('workspace.namePlaceholder') }, 'demo', locale, demo)
    }).catch(() => { /* Keep the setup action available if the demo pack cannot load. */ }).finally(() => setSeeding(false))
  }, [store, locale, t])

  return (
    <TicketStoreContext.Provider value={store}>{seeding ? null : children}</TicketStoreContext.Provider>
  )
}

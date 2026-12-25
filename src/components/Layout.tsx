import { Suspense, useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useOutlet } from 'react-router-dom'
import { Navbar } from './Navbar'
import { Sidebar } from './Sidebar'
import { WorkspaceSetup } from './WorkspaceSetup'
import { WorkspaceBar } from './WorkspaceBar'
import { StorageNotice } from './StorageNotice'
import { useTicketStore } from '../hooks/useTicketStore'
import { useLocale } from '../hooks/useLocale'
import { LanguageNotice } from './LanguageSelector'
import { useMediaQuery } from '../hooks/useMediaQuery'

export const Layout = () => {
  const { t } = useLocale()
  const [isSidebarOpen, setSidebarOpen] = useState(false)
  const isMobile = useMediaQuery('(max-width: 900px)')
  const { workspace, locked } = useTicketStore()
  const outlet = useOutlet()
  const location = useLocation()
  const previousPath = useRef(location.pathname)
  useEffect(() => {
    if (previousPath.current !== location.pathname) document.getElementById('page-heading')?.focus()
    previousPath.current = location.pathname
    setSidebarOpen(false)
  }, [location.pathname])

  return (
    <div className="app-shell">
      <a className="skip-link" href="#workspace-main">{t('nav.skip')}</a>
      <Sidebar isOpen={isSidebarOpen} isMobile={isMobile} onClose={() => setSidebarOpen(false)} />
      <div className="main-shell" inert={isMobile && isSidebarOpen}>
        <Navbar onMenuClick={() => setSidebarOpen(true)} isMenuOpen={isMobile && isSidebarOpen} />
        <LanguageNotice />
        <StorageNotice />
        <WorkspaceBar />
        <div id="workspace-main" tabIndex={-1}>
          {!workspace && location.pathname !== '/tour' && (location.pathname !== '/data' || locked) ? locked ? <section className="empty-state"><h2>{t('workspace.unavailable')}</h2></section> : location.pathname === '/' ? <WorkspaceSetup /> : <Navigate to="/" replace /> :
            <Suspense fallback={<p className="page" role="status">{t('data.processing')}</p>}><div key={location.pathname}>{outlet}</div></Suspense>}
        </div>
      </div>
    </div>
  )
}

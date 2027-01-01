import {
  BarChart3,
  ClipboardList,
  DatabaseBackup,
  Home,
  CircleHelp,
  BookOpen,
  Activity,
  LayoutDashboard,
  PlusCircle,
  Settings,
  X,
} from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { Button } from './Button'
import { useLocale } from '../hooks/useLocale'
import { useEffect, useRef } from 'react'
import { useTicketStore } from '../hooks/useTicketStore'
import { isPublicDemo } from '../config/publicDemo'

const navItems = [
  { to: '/', label: 'nav.home', icon: Home },
  { to: '/dashboard', label: 'nav.dashboard', icon: LayoutDashboard },
  { to: '/tickets', label: 'nav.tickets', icon: ClipboardList },
  { to: '/tickets/new', label: 'nav.create', icon: PlusCircle },
  { to: '/data', label: 'data.nav', icon: DatabaseBackup },
  { to: '/knowledge', label: 'kb.nav', icon: BookOpen },
  { to: '/monitoring', label: 'monitoring.nav', icon: Activity },
  { to: '/tour', label: 'tour.open', icon: CircleHelp },
  { to: '/settings', label: 'nav.settings', icon: Settings },
] as const

interface SidebarProps {
  isOpen: boolean
  onClose: () => void
  isMobile: boolean
}

export const Sidebar = ({ isOpen, onClose, isMobile }: SidebarProps) => {
  const { t } = useLocale()
  const { workspace } = useTicketStore()
  const location = useLocation()
  const sidebar = useRef<HTMLElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    if (!isMobile || !isOpen) return
    const previous = document.getElementById('mobile-menu-trigger')
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const focusable = () => Array.from(sidebar.current?.querySelectorAll<HTMLElement>('a[href], button:not(:disabled)') ?? []).filter((element) => element.getClientRects().length > 0)
    focusable()[0]?.focus()
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); closeRef.current(); return }
      if (event.key !== 'Tab') return
      const items = focusable()
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
    }
    document.addEventListener('keydown', keydown)
    return () => {
      document.removeEventListener('keydown', keydown)
      document.body.style.overflow = overflow
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  }, [isMobile, isOpen])
  return (
  <>
    <aside ref={sidebar} id="main-navigation" className={isOpen ? 'sidebar sidebar-open' : 'sidebar'} inert={isMobile && !isOpen} role={isMobile ? 'dialog' : undefined} aria-modal={isMobile && isOpen ? true : undefined} aria-label={t('nav.navigation')}>
      <div className="sidebar-header">
        <div className="brand-mark">
          <BarChart3 size={22} />
        </div>
        <div>
          <strong>{t('app.brand')}</strong>
          <span><bdi>{workspace?.workspaceName ?? t('nav.workspace')}</bdi></span>
        </div>
        <Button
          type="button"
          variant="ghost"
          className="sidebar-close"
          onClick={onClose}
          icon={<X size={18} />}
          title={t('nav.closeMenu')}
        />
      </div>

      <nav className="sidebar-nav" aria-label={t('nav.main')}>
        {navItems.filter((item) => !isPublicDemo || !['/', '/knowledge', '/monitoring'].includes(item.to)).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to !== '/tickets' || location.pathname === '/tickets/new'}
            onClick={onClose}
            className={({ isActive }) => (isActive && !(item.to === '/tickets' && location.pathname === '/tickets/new') ? 'nav-link nav-link-active' : 'nav-link')}
          >
            <item.icon size={19} />
            <span>{t(item.label)}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
    {isMobile && isOpen && <button className="sidebar-backdrop" onClick={onClose} tabIndex={-1} aria-hidden="true" />}
  </>
)
}

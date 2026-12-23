import { useLocale } from '../hooks/useLocale'
import { LanguageSelector } from './LanguageSelector'
import type { MessageKey } from '../i18n/catalogs'
import { Menu, Plus } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { Button } from './Button'
import { ThemeToggle } from './ThemeToggle'
import { useTicketStore } from '../hooks/useTicketStore'

const pageTitles: Record<string, MessageKey> = {
  '/': 'app.title',
  '/dashboard': 'nav.dashboard',
  '/tickets': 'nav.tickets',
  '/tickets/new': 'nav.create',
  '/settings': 'nav.settings',
  '/data': 'data.nav',
}

export const Navbar = ({ onMenuClick, isMenuOpen }: { onMenuClick: () => void; isMenuOpen: boolean }) => {
  const { t } = useLocale()
  const { workspace, locked } = useTicketStore()
  const location = useLocation()
  const title =
    pageTitles[location.pathname] ??
    (location.pathname.startsWith('/tickets/') ? 'nav.details' : 'nav.workspace')

  return (
    <header className="navbar">
      <div className="navbar-title">
        <Button
          type="button"
          variant="ghost"
          className="mobile-menu-button"
          onClick={onMenuClick}
          icon={<Menu size={20} />}
          title={t('nav.openMenu')}
          id="mobile-menu-trigger"
          aria-expanded={isMenuOpen}
          aria-controls="main-navigation"
        />
        <div>
          <span className="eyebrow">{t('app.platform')}</span>
          <h1 id="page-heading" tabIndex={-1}>{t(title)}</h1>
        </div>
      </div>
      <div className="navbar-language"><LanguageSelector /></div>
      <div className="navbar-actions">
        <ThemeToggle />
        {workspace && !locked && <Link className="button button-primary button-md" to="/tickets/new" aria-label={t('tickets.new')}>
          <Plus size={18} />
          <span>{t('tickets.new')}</span>
        </Link>}
      </div>
    </header>
  )
}

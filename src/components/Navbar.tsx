import { Menu, Plus } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { Button } from './Button'
import { ThemeToggle } from './ThemeToggle'

const pageTitles: Record<string, string> = {
  '/': 'IT Helpdesk Dashboard',
  '/dashboard': 'Панель управления',
  '/tickets': 'Заявки',
  '/tickets/new': 'Создать заявку',
  '/settings': 'Настройки',
}

export const Navbar = ({ onMenuClick }: { onMenuClick: () => void }) => {
  const location = useLocation()
  const title =
    pageTitles[location.pathname] ??
    (location.pathname.startsWith('/tickets/') ? 'Детали заявки' : 'Рабочая область')

  return (
    <header className="navbar">
      <div className="navbar-title">
        <Button
          type="button"
          variant="ghost"
          className="mobile-menu-button"
          onClick={onMenuClick}
          icon={<Menu size={20} />}
          title="Открыть меню"
        />
        <div>
          <span className="eyebrow">Сервисная платформа</span>
          <h1>{title}</h1>
        </div>
      </div>
      <div className="navbar-actions">
        <ThemeToggle />
        <Link className="button button-primary button-md" to="/tickets/new">
          <Plus size={18} />
          <span>Новая заявка</span>
        </Link>
      </div>
    </header>
  )
}

import {
  BarChart3,
  ClipboardList,
  Home,
  LayoutDashboard,
  PlusCircle,
  Settings,
  X,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { Button } from './Button'

const navItems = [
  { to: '/', label: 'Главная', icon: Home },
  { to: '/dashboard', label: 'Панель управления', icon: LayoutDashboard },
  { to: '/tickets', label: 'Заявки', icon: ClipboardList },
  { to: '/tickets/new', label: 'Создать заявку', icon: PlusCircle },
  { to: '/settings', label: 'Настройки', icon: Settings },
]

interface SidebarProps {
  isOpen: boolean
  onClose: () => void
}

export const Sidebar = ({ isOpen, onClose }: SidebarProps) => (
  <>
    <aside className={isOpen ? 'sidebar sidebar-open' : 'sidebar'}>
      <div className="sidebar-header">
        <div className="brand-mark">
          <BarChart3 size={22} />
        </div>
        <div>
          <strong>IT Helpdesk</strong>
          <span>University Systems</span>
        </div>
        <Button
          type="button"
          variant="ghost"
          className="sidebar-close"
          onClick={onClose}
          icon={<X size={18} />}
          title="Закрыть меню"
        />
      </div>

      <nav className="sidebar-nav" aria-label="Основная навигация">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onClick={onClose}
            className={({ isActive }) => (isActive ? 'nav-link nav-link-active' : 'nav-link')}
          >
            <item.icon size={19} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
    {isOpen && <button className="sidebar-backdrop" onClick={onClose} aria-label="Закрыть меню" />}
  </>
)

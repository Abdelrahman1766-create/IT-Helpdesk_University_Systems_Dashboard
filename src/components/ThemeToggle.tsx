import { Moon, Sun } from 'lucide-react'
import { Button } from './Button'
import { useAppTheme } from '../hooks/useAppTheme'

export const ThemeToggle = () => {
  const { theme, toggleTheme } = useAppTheme()
  const isDark = theme === 'dark'

  return (
    <Button
      type="button"
      variant="secondary"
      className="theme-toggle"
      onClick={toggleTheme}
      icon={isDark ? <Sun size={18} /> : <Moon size={18} />}
      title={isDark ? 'Светлая тема' : 'Тёмная тема'}
    >
      {isDark ? 'Светлая тема' : 'Тёмная тема'}
    </Button>
  )
}

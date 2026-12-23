import { useLocale } from '../hooks/useLocale'
import { Moon, Sun } from 'lucide-react'
import { Button } from './Button'
import { useAppTheme } from '../hooks/useAppTheme'

export const ThemeToggle = () => {
  const { t } = useLocale()
  const { theme, toggleTheme } = useAppTheme()
  const isDark = theme === 'dark'

  return (
    <Button
      type="button"
      variant="secondary"
      className="theme-toggle"
      onClick={toggleTheme}
      icon={isDark ? <Sun size={18} /> : <Moon size={18} />}
      title={t(isDark ? 'theme.light' : 'theme.dark')}
    >
      {t(isDark ? 'theme.light' : 'theme.dark')}
    </Button>
  )
}

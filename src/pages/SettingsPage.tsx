import { DatabaseBackup, Info, Moon, Sun } from 'lucide-react'
import { AnimatedPage } from '../components/AnimatedPage'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { ThemeToggle } from '../components/ThemeToggle'
import { useAppTheme } from '../hooks/useAppTheme'
import { useTicketStore } from '../hooks/useTicketStore'

export const SettingsPage = () => {
  const { theme } = useAppTheme()
  const { resetTickets } = useTicketStore()

  const handleResetTickets = () => {
    const confirmed = window.confirm('Восстановить демо-заявки? Текущий список будет заменён.')

    if (confirmed) {
      resetTickets()
    }
  }

  return (
    <AnimatedPage>
      <section className="settings-grid">
        <Card animated className="settings-card">
          <div className="settings-icon">{theme === 'dark' ? <Moon size={22} /> : <Sun size={22} />}</div>
          <div>
            <span className="eyebrow">Внешний вид</span>
            <h2>Настройки темы</h2>
            <p>Выбранный режим сохраняется в LocalStorage и применяется при следующем запуске.</p>
          </div>
          <ThemeToggle />
        </Card>

        <Card animated className="settings-card">
          <div className="settings-icon">
            <Info size={22} />
          </div>
          <div>
            <span className="eyebrow">О приложении</span>
            <h2>IT Helpdesk Dashboard</h2>
            <p>
              React + Vite + TypeScript приложение для управления обращениями,
              системными заявками, статусами, приоритетами и комментариями без backend.
            </p>
          </div>
        </Card>

        <Card animated className="settings-card">
          <div className="settings-icon">
            <DatabaseBackup size={22} />
          </div>
          <div>
            <span className="eyebrow">Демо-данные</span>
            <h2>Восстановить заявки</h2>
            <p>
              Верните стартовый набор заявок, если хотите заново показать сценарии
              поиска, фильтрации и смены статусов.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            className="settings-action"
            onClick={handleResetTickets}
          >
            Восстановить демо
          </Button>
        </Card>
      </section>
    </AnimatedPage>
  )
}

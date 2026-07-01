import { AlertTriangle, CheckCircle2, Clock3, ListChecks, Ticket } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AnimatedPage } from '../components/AnimatedPage'
import { Badge } from '../components/Badge'
import { Card } from '../components/Card'
import { StatCard } from '../components/StatCard'
import { useTicketStore } from '../hooks/useTicketStore'
import { formatDate } from '../utils/labels'

export const DashboardPage = () => {
  const { tickets, stats } = useTicketStore()
  const recentTickets = [...tickets]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5)

  const statusBars = [
    { label: 'Открыта', value: stats.open, className: 'bar-open' },
    { label: 'В работе', value: stats.inProgress, className: 'bar-progress' },
    { label: 'Решена', value: stats.resolved, className: 'bar-resolved' },
  ]

  const maxStatus = Math.max(stats.total, 1)

  return (
    <AnimatedPage>
      <section className="stats-grid">
        <StatCard title="Всего заявок" value={stats.total} caption="Все обращения" icon={<Ticket size={22} />} />
        <StatCard title="Открытые" value={stats.open} caption="Ожидают обработки" icon={<Clock3 size={22} />} tone="amber" />
        <StatCard title="В работе" value={stats.inProgress} caption="Назначены специалистам" icon={<ListChecks size={22} />} tone="blue" />
        <StatCard title="Решённые" value={stats.resolved} caption="Закрытые задачи" icon={<CheckCircle2 size={22} />} tone="green" />
        <StatCard title="Высокий приоритет" value={stats.high} caption="Требуют внимания" icon={<AlertTriangle size={22} />} tone="red" />
      </section>

      <section className="dashboard-grid">
        <Card animated className="dashboard-panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">Обзор</span>
              <h2>Прогресс обработки</h2>
            </div>
          </div>
          <div className="progress-list">
            {statusBars.map((bar) => (
              <div className="progress-item" key={bar.label}>
                <div>
                  <span>{bar.label}</span>
                  <strong>{bar.value}</strong>
                </div>
                <div
                  className="progress-track"
                  role="progressbar"
                  aria-label={bar.label}
                  aria-valuenow={bar.value}
                  aria-valuemin={0}
                  aria-valuemax={maxStatus}
                >
                  <span
                    className={bar.className}
                    style={{ width: `${Math.max((bar.value / maxStatus) * 100, 4)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card animated className="dashboard-panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">Последние события</span>
              <h2>Недавние заявки</h2>
            </div>
            <Link to="/tickets">Все заявки</Link>
          </div>
          <div className="recent-list">
            {recentTickets.length === 0 ? (
              <div className="compact-empty">
                <strong>Заявок пока нет</strong>
                <span>Создайте первую заявку, чтобы увидеть активность команды.</span>
              </div>
            ) : (
              recentTickets.map((ticket) => (
                <Link className="recent-item" to={`/tickets/${ticket.id}`} key={ticket.id}>
                  <div>
                    <strong>{ticket.title}</strong>
                    <span>{ticket.requesterName} · {formatDate(ticket.createdAt)}</span>
                  </div>
                  <Badge type="status" value={ticket.status} />
                </Link>
              ))
            )}
          </div>
        </Card>
      </section>
    </AnimatedPage>
  )
}

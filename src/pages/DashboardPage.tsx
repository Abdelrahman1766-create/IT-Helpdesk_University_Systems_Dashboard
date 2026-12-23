import { AlertTriangle, CheckCircle2, Clock3, ListChecks, Ticket } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AnimatedPage } from '../components/AnimatedPage'
import { Badge } from '../components/Badge'
import { Card } from '../components/Card'
import { StatCard } from '../components/StatCard'
import { useTicketStore } from '../hooks/useTicketStore'
import { LocalizedDate } from '../components/LocalizedDate'
import { useLocale } from '../hooks/useLocale'
import { selectTickets } from '../domain/tickets'

export const DashboardPage = () => {
  const { t, number } = useLocale()
  const { tickets, stats } = useTicketStore()
  const recentTickets = selectTickets(tickets, { query: '', status: 'all', priority: 'all', sortOrder: 'newest' }).slice(0, 5)

  const statusBars = [
    { label: t('status.open'), value: stats.open, className: 'bar-open' },
    { label: t('status.in-progress'), value: stats.inProgress, className: 'bar-progress' },
    { label: t('status.resolved'), value: stats.resolved, className: 'bar-resolved' },
  ]

  const maxStatus = Math.max(stats.total, 1)

  return (
    <AnimatedPage>
      <section className="stats-grid">
        <StatCard title={t('dashboard.total')} value={stats.total} caption={t('archive.excluded')} icon={<Ticket size={22} />} />
        <StatCard title={t('dashboard.open')} value={stats.open} caption={t('dashboard.waiting')} icon={<Clock3 size={22} />} tone="amber" />
        <StatCard title={t('dashboard.inProgress')} value={stats.inProgress} caption={t('dashboard.current')} icon={<ListChecks size={22} />} tone="blue" />
        <StatCard title={t('dashboard.resolved')} value={stats.resolved} caption={t('dashboard.completed')} icon={<CheckCircle2 size={22} />} tone="green" />
        <StatCard title={t('dashboard.high')} value={stats.high} caption={t('dashboard.unresolved')} icon={<AlertTriangle size={22} />} tone="red" />
      </section>

      <section className="dashboard-grid">
        <Card animated className="dashboard-panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">{t('dashboard.overview')}</span>
              <h2>{t('dashboard.progress')}</h2>
            </div>
          </div>
          <div className="progress-list">
            {statusBars.map((bar) => (
              <div className="progress-item" key={bar.className}>
                <div>
                  <span>{bar.label}</span>
                  <strong>{number(bar.value)}</strong>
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
                    style={{ width: `${(bar.value / maxStatus) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card animated className="dashboard-panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">{t('dashboard.recentLabel')}</span>
              <h2>{t('dashboard.recent')}</h2>
            </div>
            <Link to="/tickets">{t('dashboard.allTickets')}</Link>
          </div>
          <div className="recent-list">
            {recentTickets.length === 0 ? (
              <div className="compact-empty">
                <strong>{t('tickets.empty')}</strong>
                <span>{t('dashboard.emptyBody')}</span>
              </div>
            ) : (
              recentTickets.map((ticket) => (
                <Link className="recent-item" to={`/tickets/${ticket.id}`} key={ticket.id}>
                  <div>
                    <strong dir="auto">{ticket.title}</strong>
                    <span><bdi>{ticket.requesterName}</bdi> · <LocalizedDate value={ticket.createdAt} /></span>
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

import { motion } from 'framer-motion'
import { ArrowRight, Bell, Database, LockKeyhole, Workflow } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AnimatedPage } from '../components/AnimatedPage'
import { Card } from '../components/Card'
import { useLocale } from '../hooks/useLocale'
import { useTicketStore } from '../hooks/useTicketStore'

const features = [
  {
    icon: Bell,
    title: 'landing.queue',
    text: 'landing.queueBody',
  },
  {
    icon: Workflow,
    title: 'landing.status',
    text: 'landing.statusBody',
  },
  {
    icon: Database,
    title: 'nav.workspace',
    text: 'landing.workspaceBody',
  },
  {
    icon: LockKeyhole,
    title: 'landing.demo',
    text: 'landing.demoBody',
  },
] as const

export const LandingPage = () => {
  const { t, number } = useLocale()
  const { stats, workspace, dataMode } = useTicketStore()
  const bars = [stats.open, stats.inProgress, stats.resolved]
  return (
  <AnimatedPage>
    <section className="landing-hero">
      <div className="hero-copy">
        <span className="eyebrow">{t('app.title')}</span>
        <h2 dir="auto">{workspace?.workspaceName ?? t('workspace.namePlaceholder')}</h2>
        <p>
          {t('landing.summary')}
        </p>
        <div className="hero-actions">
          <Link className="button button-primary button-md" to="/dashboard">
            <span>{t('landing.open')}</span>
            <ArrowRight size={18} className="directional-icon" />
          </Link>
          <Link className="button button-secondary button-md" to="/tickets/new">
            {t('nav.create')}
          </Link>
        </div>
      </div>

      <motion.div
        className="hero-visual"
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.1, duration: 0.45 }}
      >
        <div className="visual-topbar">
          <span />
          <span />
          <span />
        </div>
        <div className="visual-grid">
          <div className="visual-card large">
            <span>{t('dashboard.open')}</span>
            <strong>{number(stats.open)}</strong>
            <div className="mini-bars">
              {bars.map((value, index) => <i key={index} style={{ height: `${value / Math.max(stats.total, 1) * 100}%` }} />)}
            </div>
          </div>
          <div className="visual-card">
            <span>{t('dashboard.resolved')}</span>
            <strong>{number(stats.resolved)}</strong>
          </div>
          <div className="visual-ticket high">{t('dashboard.high')} · {number(stats.high)}</div>
          <div className="visual-ticket medium">{t('dashboard.inProgress')} · {number(stats.inProgress)}</div>
          <div className="visual-ticket low">{t(dataMode === 'demo' ? 'workspace.demoTickets' : 'workspace.live')} · {number(stats.total)}</div>
        </div>
      </motion.div>
    </section>

    <section className="section-heading">
      <span className="eyebrow">{t('landing.features')}</span>
      <h2>{t('landing.featuresTitle')}</h2>
    </section>

    <section className="feature-grid">
      {features.map((feature, index) => (
        <Card animated className="feature-card" key={feature.title} style={{ transitionDelay: `${index * 60}ms` }}>
          <feature.icon size={24} />
          <h3>{t(feature.title)}</h3>
          <p>{t(feature.text)}</p>
        </Card>
      ))}
    </section>
  </AnimatedPage>
)
}

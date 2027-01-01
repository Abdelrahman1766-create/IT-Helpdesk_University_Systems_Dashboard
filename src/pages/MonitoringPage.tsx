import { useCallback, useEffect, useState } from 'react'
import { Activity, CheckCircle2, Clock3, RotateCw, ShieldAlert, XCircle } from 'lucide-react'
import { AnimatedPage } from '../components/AnimatedPage'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { StatCard } from '../components/StatCard'
import { useLocale } from '../hooks/useLocale'
import { useTicketStore } from '../hooks/useTicketStore'
import { acceptanceRate, isMonitoringSnapshot, type AiProvider, type MonitoringSnapshot } from '../domain/monitoring'
import { requestApi } from '../services/apiClient'

const providers: AiProvider[] = ['demo', 'ollama', 'gemini']

export const MonitoringPage = () => {
  const { t, number } = useLocale()
  const { dataMode } = useTicketStore()
  const [dataset, setDataset] = useState<'live' | 'demo'>(dataMode)
  const [snapshot, setSnapshot] = useState<MonitoringSnapshot | null>(null)
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(true)
  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const response = await requestApi('/api/monitoring')
      if (!response.ok) throw new Error('offline')
      const value: unknown = await response.json()
      if (!isMonitoringSnapshot(value)) throw new Error('invalid')
      setSnapshot(value); setError(false)
    } catch { setError(true) }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void refresh() }, [refresh])
  const bucket = snapshot?.[dataset]
  const reviewed = (bucket?.feedback.accepted ?? 0) + (bucket?.feedback.rejected ?? 0)
  const percent = (value: number) => `${number(Math.round(value * 100))}%`
  const rows = providers.map((provider) => ({ provider, count: bucket?.providers[provider] ?? 0, stats: bucket?.providerStats[provider], feedback: bucket?.feedbackByProvider[provider] }))

  return <AnimatedPage>
    <header className="monitoring-heading">
      <div><span className="eyebrow">{t('monitoring.nav')}</span><h1>{t('monitoring.title')}</h1><p className="muted">{t('monitoring.intro')}</p></div>
      <Button variant="secondary" icon={<RotateCw size={17} />} onClick={() => void refresh()} disabled={loading}>{t('monitoring.refresh')}</Button>
    </header>
    <div className="monitoring-segments" role="group" aria-label={t('workspace.dataset')}>
      {(['live', 'demo'] as const).map((value) => <button key={value} type="button" className={dataset === value ? 'active' : ''} aria-pressed={dataset === value} onClick={() => setDataset(value)}>{t(value === 'live' ? 'monitoring.live' : 'monitoring.demo')}</button>)}
    </div>
    {error && <div role="alert" className="data-warning">{t('monitoring.offline')}</div>}
    {bucket && <>
      <section className="stats-grid" aria-label={t('monitoring.title')}>
        <StatCard title={t('monitoring.requests')} value={bucket.requests} caption={t('monitoring.provider')} icon={<Activity size={21} />} />
        <StatCard title={t('monitoring.successes')} value={bucket.successes} caption={t('monitoring.requests')} icon={<CheckCircle2 size={21} />} tone="green" />
        <StatCard title={t('monitoring.failures')} value={bucket.failures} caption={t('monitoring.requests')} icon={<XCircle size={21} />} tone="red" />
        <StatCard title={t('monitoring.average')} value={t('monitoring.milliseconds', { value: number(bucket.requests ? Math.round(bucket.durationMs / bucket.requests) : 0) })} caption={t('monitoring.requests')} icon={<Clock3 size={21} />} tone="blue" />
        <StatCard title={t('monitoring.errorRate')} value={percent(bucket.requests ? bucket.failures / bucket.requests : 0)} caption={t('monitoring.requests')} icon={<ShieldAlert size={21} />} tone="amber" />
      </section>
      {bucket.requests === 0 && <p className="compact-empty">{t('monitoring.empty')}</p>}
      <div className="monitoring-grid">
        <Card className="dashboard-panel"><div className="panel-header"><h2>{t('monitoring.provider')}</h2></div>
          <div className="monitoring-provider-list">{rows.map(({ provider, count, stats, feedback }) => <div className="monitoring-provider" key={provider}>
            <div className="monitoring-provider-head"><strong>{provider === 'demo' ? 'Mock' : provider === 'ollama' ? 'Ollama' : 'Gemini'}</strong><span className={provider === 'demo' ? 'monitoring-simulated' : 'monitoring-real'}>{t(provider === 'demo' ? 'monitoring.simulated' : 'monitoring.real')}</span></div>
            <div className="progress-track" role="progressbar" aria-label={provider} aria-valuenow={count} aria-valuemin={0} aria-valuemax={Math.max(bucket.requests, 1)}><span className="bar-progress" style={{ width: `${bucket.requests ? count / bucket.requests * 100 : 0}%` }} /></div>
            <small className="muted">{number(count)} {t('monitoring.requests')} · {number(stats?.successes ?? 0)} {t('monitoring.successes')} · {number(stats?.failures ?? 0)} {t('monitoring.failures')} · {t('monitoring.milliseconds', { value: number(count ? Math.round((stats?.durationMs ?? 0) / count) : 0) })}</small>
            <small className="muted">{number(feedback?.accepted ?? 0)} {t('monitoring.accepted')} · {number(feedback?.rejected ?? 0)} {t('monitoring.rejectedCount')}</small>
          </div>)}</div></Card>
        <Card className="dashboard-panel"><div className="panel-header"><h2>{t('monitoring.feedback')}</h2></div>
          <dl className="monitoring-list"><div><dt>{t('monitoring.accepted')}</dt><dd>{number(bucket.feedback.accepted)}</dd></div><div><dt>{t('monitoring.rejectedCount')}</dt><dd>{number(bucket.feedback.rejected)}</dd></div><div><dt>{t('monitoring.acceptance')}</dt><dd>{reviewed ? percent(acceptanceRate(bucket)) : '—'}</dd></div><div><dt>{t('monitoring.categoryCorrections')}</dt><dd>{number(bucket.feedback.categoryCorrections)}</dd></div><div><dt>{t('monitoring.priorityCorrections')}</dt><dd>{number(bucket.feedback.priorityCorrections)}</dd></div></dl>
        </Card>
        <Card className="dashboard-panel"><div className="panel-header"><h2>{t('monitoring.retrieval')}</h2></div>
          <dl className="monitoring-list"><div><dt>{t('monitoring.retrieved')}</dt><dd>{number(bucket.retrieval.retrieved)}</dd></div><div><dt>{t('monitoring.noMatch')}</dt><dd>{number(bucket.retrieval['no-match'])}</dd></div><div><dt>{t('monitoring.unavailable')}</dt><dd>{number(bucket.retrieval.unavailable)}</dd></div><div><dt>{t('monitoring.notApplicable')}</dt><dd>{number(bucket.retrieval['not-applicable'])}</dd></div><div><dt>{t('monitoring.withheld')}</dt><dd>{number(bucket.withheldCategory)}</dd></div></dl>
        </Card>
        <section className="monitoring-evaluation"><h2>{t('monitoring.evaluation')}</h2><p className="muted">{t('monitoring.evalInfo')}</p></section>
      </div>
    </>}
  </AnimatedPage>
}

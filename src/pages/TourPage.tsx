import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useTickets } from '../hooks/useTickets'
import { useTicketStore } from '../hooks/useTicketStore'
import { TicketStoreContext } from '../providers/ticketStoreContext'
import { useLocale } from '../hooks/useLocale'
import { createProfessionalDemo } from '../data/professionalDemo'
import { Button } from '../components/Button'
import { DashboardPage } from './DashboardPage'
import { CreateTicketPage } from './CreateTicketPage'
import { TicketsPage } from './TicketsPage'
import { DataManagementPage } from './DataManagementPage'

const steps = [
  { title: 'tour.dashboard', body: 'tour.dashboardBody', view: 'dashboard', target: '.stats-grid .stat-card:first-child' },
  { title: 'tour.creation', body: 'tour.creationBody', view: 'create', target: '.ticket-form .form-grid' },
  { title: 'tour.priorities', body: 'tour.prioritiesBody', view: 'create', target: '.ticket-form select[name="priority"]' },
  { title: 'tour.management', body: 'tour.managementBody', view: 'tickets', target: '.filters-panel' },
  { title: 'tour.analytics', body: 'tour.analyticsBody', view: 'dashboard', target: '.progress-list' },
  { title: 'tour.backup', body: 'tour.backupBody', view: 'data', target: '.data-tabs' },
] as const

const TourExperience = () => {
  const { t, locale, number } = useLocale()
  const { workspace, saveWorkspace } = useTicketStore()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [failed, setFailed] = useState(false)
  const [rect, setRect] = useState<DOMRect | null>(null)
  const panel = useRef<HTMLDivElement>(null)
  const starting = useRef(false)

  useEffect(() => {
    if (workspace || starting.current) return
    starting.current = true
    let active = true
    void createProfessionalDemo('it-services', locale).then((demo) => {
      if (!active) return
      const result = saveWorkspace({ templateId: 'it-services', organizationName: t('workspace.demoOrganization'), workspaceName: t('workspace.namePlaceholder') }, 'demo', locale, demo)
      if (!result.ok) setFailed(true)
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false; starting.current = false }
  }, [workspace, locale, saveWorkspace, t])

  useLayoutEffect(() => {
    if (!workspace) return
    const target = document.querySelector<HTMLElement>(`.tour-preview ${(steps[step] ?? steps[0]).target}`)
    if (!target) return
    target.scrollIntoView({ block: 'center', behavior: 'instant' })
    const update = () => setRect(target.getBoundingClientRect())
    const frame = requestAnimationFrame(update)
    const timer = window.setTimeout(update, 350)
    const observer = new ResizeObserver(update)
    observer.observe(target)
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    panel.current?.focus()
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
      observer.disconnect()
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [step, workspace])

  if (failed) return <section className="page"><p role="alert" className="field-error">{t('workspace.demoFailed')}</p><Button onClick={() => navigate('/')}>{t('tour.start')}</Button></section>
  if (!workspace) return <p className="page" role="status">{t('data.processing')}</p>

  const current = steps[step] ?? steps[0]
  const close = () => navigate('/')
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') { event.preventDefault(); close() }
    if (event.key !== 'Tab') return
    const focusable = Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? [])
    const first = focusable[0]
    const last = focusable.at(-1)
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
  }
  const top = rect ? Math.max(8, rect.top - 8) : 0
  const left = rect ? Math.max(8, rect.left - 8) : 0
  const width = rect ? Math.min(window.innerWidth - left - 8, rect.width + 16) : 0
  const height = rect ? Math.min(window.innerHeight - top - 8, rect.height + 16) : 0

  return <section className="tour-shell" aria-label={t('tour.open')}>
    <div className="tour-preview" inert aria-hidden="true">
      {current.view === 'dashboard' && <DashboardPage />}
      {current.view === 'create' && <CreateTicketPage />}
      {current.view === 'tickets' && <TicketsPage />}
      {current.view === 'data' && <DataManagementPage />}
    </div>
    <div className="tour-shield" aria-hidden="true" />
    {rect && <div className="tour-spotlight" aria-hidden="true" style={{ top, left, width, height }} />}
    <div ref={panel} className={`tour-panel tour-panel-${rect && rect.top > window.innerHeight * 0.55 ? 'top' : 'bottom'}`} role="dialog" aria-modal="true" aria-labelledby="tour-title" tabIndex={-1} onKeyDown={onKeyDown}>
      <div className="tour-panel-heading"><span>{t('tour.step', { current: number(step + 1), total: number(steps.length) })}</span><button type="button" className="tour-skip" onClick={close}>{t('tour.skip')}</button></div>
      <h2 id="tour-title">{t(current.title)}</h2>
      <p>{t(current.body)}</p>
      <div className="tour-progress" aria-label={t('tour.progress')}>{steps.map((item, index) => <span key={item.title} aria-current={index === step ? 'step' : undefined} />)}</div>
      <div className="tour-actions">
        {step > 0 && <Button variant="secondary" icon={<ArrowLeft size={17} className="directional-icon" />} onClick={() => setStep(step - 1)}>{t('tour.back')}</Button>}
        <Button icon={step < steps.length - 1 ? <ArrowRight size={17} className="directional-icon" /> : undefined} onClick={step < steps.length - 1 ? () => setStep(step + 1) : close}>{t(step < steps.length - 1 ? 'tour.next' : 'tour.start')}</Button>
      </div>
    </div>
  </section>
}

export const TourPage = () => {
  const [storage] = useState(() => {
    const entries = new Map<string, string>()
    return { getItem: (key: string) => entries.get(key) ?? null, setItem: (key: string, value: string) => { entries.set(key, value) } }
  })
  const tourStore = useTickets(storage)
  return <TicketStoreContext.Provider value={tourStore}><TourExperience /></TicketStoreContext.Provider>
}

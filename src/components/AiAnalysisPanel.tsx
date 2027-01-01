import { useEffect, useRef, useState } from 'react'
import { BrainCircuit, RotateCw } from 'lucide-react'
import { Card } from './Card'
import { Button } from './Button'
import { Badge } from './Badge'
import { useLocale } from '../hooks/useLocale'
import { useTicketStore } from '../hooks/useTicketStore'
import { createSingleTicketAiInput } from '../domain/analysisInput'
import { isAiAnalysisResponse, type AiAnalysisResponse } from '../domain/aiAnalysis'
import { isAutomationJobResponse, type AutomationJobResponse } from '../domain/automation'
import { categoryLabel, ticketPriorityOptions, workspaceCategoryOptions } from '../utils/labels'
import type { Ticket, TicketPriority } from '../types/ticket'
import type { FeedbackEvent } from '../domain/monitoring'
import { isPublicDemo } from '../config/publicDemo'
import { requestApi } from '../services/apiClient'
import { publicDemoAnalysis } from '../domain/publicDemoAnalysis'

interface ReviewState { response: AiAnalysisResponse; revision: string; updatedAt: string }
type ErrorKey = 'ai.unavailable' | 'ai.invalidResponse' | 'ai.failed' | 'ai.stale'

export const AiAnalysisPanel = ({ ticket }: { ticket: Ticket }) => {
  const { t, locale } = useLocale()
  const { data, revision, updateTicket, locked, workspace, tickets } = useTicketStore()
  const [review, setReview] = useState<ReviewState | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<ErrorKey | null>(null)
  const [saved, setSaved] = useState(false)
  const [applyPriority, setApplyPriority] = useState(false)
  const [applyCategory, setApplyCategory] = useState(false)
  const [approved, setApproved] = useState(false)
  const [selectedPriority, setSelectedPriority] = useState<TicketPriority | ''>('')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [dismissed, setDismissed] = useState(false)
  const [rejected, setRejected] = useState(false)
  const [feedbackPending, setFeedbackPending] = useState<FeedbackEvent | null>(null)
  const [feedbackError, setFeedbackError] = useState(false)
  const [automationJob, setAutomationJob] = useState<AutomationJobResponse | null>(null)
  const [automationBusy, setAutomationBusy] = useState(false)
  const [automationError, setAutomationError] = useState(false)
  const controller = useRef<AbortController | null>(null)

  useEffect(() => () => controller.current?.abort(), [])
  useEffect(() => {
    if (isPublicDemo || data.dataMode !== 'live' || ticket.origin !== 'user') return
    let active = true
    const load = async () => {
      if (document.visibilityState === 'hidden') return
      try {
        const response = await requestApi(`/api/automation/tickets/${ticket.id}`)
        if (!response.ok) return
        const payload: unknown = await response.json()
        const input = createSingleTicketAiInput(data, ticket, locale, t)
        if (!active || !isAutomationJobResponse(payload, new Set(input.categories.map((item) => item.id))) ||
          payload.ticketId !== ticket.id) return
        setAutomationJob(payload)
        if (payload.status === 'completed' && payload.result && payload.sourceUpdatedAt === ticket.updatedAt) {
          setReview((current) => current ?? (dismissed ? null : { response: payload.result!, revision, updatedAt: ticket.updatedAt }))
        }
      } catch { /* The manual Analyze action remains available if automation is offline. */ }
    }
    void load()
    const interval = automationJob?.status === 'processing' ? window.setInterval(() => void load(), 4000) : undefined
    document.addEventListener('visibilitychange', load)
    return () => { active = false; if (interval !== undefined) window.clearInterval(interval); document.removeEventListener('visibilitychange', load) }
  }, [automationJob?.status, data, dismissed, locale, revision, t, ticket])

  const sendFeedback = async (event: FeedbackEvent) => {
    if (isPublicDemo) return
    setFeedbackPending(event)
    setFeedbackError(false)
    try {
      const response = await requestApi('/api/monitoring/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(event) })
      if (!response.ok || !response.headers.get('content-type')?.toLowerCase().includes('application/json')) throw new Error('feedback_unavailable')
      const receipt: unknown = await response.json()
      if (!receipt || typeof receipt !== 'object' || (receipt as Record<string, unknown>).status !== 'recorded' ||
        typeof (receipt as Record<string, unknown>).duplicate !== 'boolean') throw new Error('feedback_unavailable')
      setFeedbackPending(null)
    } catch { setFeedbackError(true) }
  }

  const submitAutomation = async () => {
    setAutomationBusy(true)
    setAutomationError(false)
    try {
      const input = createSingleTicketAiInput(data, ticket, locale, t)
      const retry = automationJob?.status === 'failed'
      const response = await requestApi(retry ? `/api/automation/tickets/${ticket.id}/retry` : '/api/automation/tickets', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
      })
      const payload: unknown = await response.json()
      if (!response.ok || !isAutomationJobResponse(payload, new Set(input.categories.map((item) => item.id)))) throw new Error('automation_failed')
      setAutomationJob(payload)
    } catch { setAutomationError(true) }
    finally { setAutomationBusy(false) }
  }

  const analyze = async () => {
    controller.current?.abort()
    const abort = new AbortController()
    controller.current = abort
    setLoading(true)
    setError(null)
    setReview(null)
    setSaved(false)
    setApproved(false)
    setApplyPriority(false)
    setApplyCategory(false)
    setSelectedPriority('')
    setSelectedCategory('')
    setDismissed(false)
    setRejected(false)
    try {
      if (isPublicDemo) {
        setReview({ response: publicDemoAnalysis(locale), revision, updatedAt: ticket.updatedAt })
        return
      }
      const input = createSingleTicketAiInput(data, ticket, locale, t)
      const response = await requestApi('/api/ai/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), signal: abort.signal })
      if (!response.ok) throw new Error(response.status === 400 ? 'invalid' : 'unavailable')
      if (!response.headers.get('content-type')?.toLowerCase().includes('application/json')) throw new Error('unavailable')
      const payload: unknown = await response.json()
      if (!isAiAnalysisResponse(payload, new Set(input.categories.map((item) => item.id)))) throw new Error('invalid')
      if (!abort.signal.aborted) setReview({ response: payload, revision, updatedAt: ticket.updatedAt })
    } catch (cause) {
      if (abort.signal.aborted) return
      const unavailable = cause instanceof TypeError || cause instanceof Error && cause.message === 'unavailable'
      setError(cause instanceof Error && cause.message === 'invalid' ? 'ai.invalidResponse' : unavailable ? 'ai.unavailable' : 'ai.failed')
    } finally { if (!abort.signal.aborted) setLoading(false) }
  }

  const current = review && review.revision === revision && review.updatedAt === ticket.updatedAt
  const analysis = review?.response.analysis
  const priorityChoice = selectedPriority || analysis?.suggestedPriority
  const categoryChoice = selectedCategory || analysis?.suggestedCategory
  const categoryOptions = workspace ? workspaceCategoryOptions(workspace, tickets, t) : []
  const automationStale = Boolean(automationJob && automationJob.sourceUpdatedAt !== ticket.updatedAt && !saved)
  const hasChanges = Boolean(analysis && ((applyPriority && priorityChoice && priorityChoice !== ticket.priority) ||
    (applyCategory && categoryChoice && categoryChoice !== ticket.category)))
  const apply = () => {
    if (!analysis || !current || !approved || !hasChanges || locked) return
    const patch = {
      ...(applyPriority && priorityChoice ? { priority: priorityChoice } : {}),
      ...(applyCategory && categoryChoice ? { category: categoryChoice } : {}),
    }
    if (updateTicket(ticket.id, patch).ok) {
      setSaved(true); setApproved(false)
      void sendFeedback({ eventId: crypto.randomUUID(), dataset: data.dataMode, provider: review.response.mode,
        decision: 'accepted', categoryCorrected: Boolean(applyCategory && categoryChoice && categoryChoice !== analysis.suggestedCategory),
        priorityCorrected: Boolean(applyPriority && priorityChoice && priorityChoice !== analysis.suggestedPriority) })
    }
    else setError('ai.failed')
  }
  const reject = () => {
    if (!review || !current || saved) return
    setDismissed(true); setRejected(true); setReview(null)
    void sendFeedback({ eventId: crypto.randomUUID(), dataset: data.dataMode, provider: review.response.mode,
      decision: 'rejected', categoryCorrected: false, priorityCorrected: false })
  }

  return <Card animated className="ai-panel">
    <div className="panel-header ai-panel-header">
      <div><span className="eyebrow">{t('ai.eyebrow')}</span><h2>{t('ai.title')}</h2></div>
      <Button icon={review ? <RotateCw size={18} /> : <BrainCircuit size={18} />} onClick={() => void analyze()} disabled={loading || locked} aria-busy={loading}>
        {t(loading ? 'ai.loading' : review ? 'ai.retry' : 'ai.analyze')}
      </Button>
    </div>
    <p className="muted ai-privacy">{t(isPublicDemo ? 'ai.publicPrivacy' : 'ai.privacy')}</p>
    {data.dataMode === 'live' && ticket.origin === 'user' && <div className="automation-status" role="status">
      {automationJob?.status === 'processing' && <p>{t('automation.processing')}</p>}
      {automationJob?.status === 'failed' && <p>{t('automation.failed')}</p>}
      {automationJob?.status === 'completed' && !automationJob.result && <p>{t('automation.resultExpired')}</p>}
      {automationStale && <p>{t('automation.stale')}</p>}
      {automationError && <p>{t('automation.unavailable')}</p>}
      {(!automationJob || automationJob.status === 'failed') && !automationStale && <Button variant="secondary" onClick={() => void submitAutomation()} disabled={automationBusy || locked}>
        {t(automationJob?.status === 'failed' ? 'automation.retry' : 'automation.start')}
      </Button>}
    </div>}
    {error && <div role="alert" className="ai-error"><p>{t(error)}</p><Button variant="secondary" onClick={() => void analyze()} disabled={loading}>{t('ai.retry')}</Button></div>}
    {rejected && <p role="status" className="muted">{t('monitoring.rejected')}</p>}
    {feedbackError && feedbackPending && <div role="alert" className="ai-error"><p>{t('monitoring.feedbackFailed')}</p>
      <Button variant="secondary" onClick={() => void sendFeedback(feedbackPending)}>{t('monitoring.retryFeedback')}</Button></div>}
    {review && analysis && <div className="ai-result">
      <p className={`ai-source ${review.response.mode === 'demo' ? 'ai-source-demo' : ''}`} role="status">
        {t(review.response.mode === 'demo' ? 'ai.simulated' : 'ai.real')} <bdi dir="ltr">{review.response.mode === 'demo' ? '' : review.response.model}</bdi>
      </p>
      {review.response.knowledgeUnavailable && <p role="status" className="data-warning">{t('kb.unavailableAnalysis')}</p>}
      {!current && !saved && <p role="alert" className="field-error">{t('ai.stale')}</p>}
      <div className="ai-result-grid">
        <section><h3>{t('ai.summary')}</h3><p dir="auto">{analysis.summary}</p></section>
        <section><h3>{t('ai.solution')}</h3><p dir="auto">{analysis.suggestedSolution}</p>
          {analysis.sourceEvidence && <div className="ai-source-evidence"><small>{t('kb.evidenceQuote')}</small>
            <blockquote dir="auto">{analysis.sourceEvidence.quote}</blockquote>
            <small dir="ltr">{analysis.sourceEvidence.documentId}:{analysis.sourceEvidence.chunkId}</small></div>}
        </section>
        <section><h3>{t('ai.response')}</h3><p dir="auto">{analysis.suggestedResponse}</p><small className="muted">{t('ai.notSent')}</small></section>
        <section><h3>{t('ai.reason')}</h3><p dir="auto">{analysis.explanation}</p></section>
      </div>
      {review.response.sources?.length ? <section className="ai-knowledge" aria-label={t('kb.sources')}>
        <h3>{t('kb.sources')}</h3>
        <p className="muted">{t('kb.sourcesNote')}</p>
        <ol>{review.response.sources.map((source) => <li key={`${source.documentId}:${source.chunkId}`}>
          <strong dir="auto">{source.title}</strong>
          <small dir="ltr">{source.documentId}:{source.chunkId}</small>
          <p dir="auto">{source.excerpt}</p>
        </li>)}</ol>
      </section> : null}
      <div className="ai-review">
        <h3>{t('ai.reviewTitle')}</h3>
        <div className="ai-recommendations">
          {analysis.suggestedPriority && <div className="ai-review-choice"><label><input type="checkbox" checked={applyPriority} onChange={(event) => setApplyPriority(event.target.checked)} disabled={!current || locked || saved} /><span>{t('ai.priority')}: <Badge type="priority" value={analysis.suggestedPriority} /></span></label>
            {applyPriority && <select className="field-control" aria-label={t('monitoring.priorityCorrection')} value={priorityChoice} onChange={(event) => setSelectedPriority(event.target.value as TicketPriority)} disabled={!current || locked || saved}>
              {ticketPriorityOptions(t).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>}</div>}
          {analysis.suggestedCategory && <div className="ai-review-choice"><label><input type="checkbox" checked={applyCategory} onChange={(event) => setApplyCategory(event.target.checked)} disabled={!current || locked || saved} /><span>{t('ai.category')}: <bdi>{categoryLabel(analysis.suggestedCategory, workspace, t)}</bdi></span></label>
            {applyCategory && workspace && <select className="field-control" aria-label={t('monitoring.categoryCorrection')} value={categoryChoice} onChange={(event) => setSelectedCategory(event.target.value)} disabled={!current || locked || saved}>
              {categoryOptions.concat(categoryOptions.some((option) => option.value === analysis.suggestedCategory) ? [] : [{ value: analysis.suggestedCategory, label: categoryLabel(analysis.suggestedCategory, workspace, t) }]).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>}</div>}
          {!analysis.suggestedCategory && <p className="muted ai-no-category">{t('ai.noCategory')}</p>}
        </div>
        <label className="ai-approval"><input type="checkbox" checked={approved} onChange={(event) => setApproved(event.target.checked)} disabled={!current || locked || saved} /><span>{t('ai.approval')}</span></label>
        <div className="ai-review-actions"><Button onClick={apply} disabled={!current || !approved || !hasChanges || locked || saved}>{t('ai.apply')}</Button>
          <Button variant="secondary" onClick={reject} disabled={!current || saved}>{t('monitoring.reject')}</Button></div>
        {saved && <p className="inline-success" role="status">{t('ai.applied')}</p>}
        <p className="muted ai-review-note">{t('ai.reviewNote')}</p>
      </div>
    </div>}
  </Card>
}

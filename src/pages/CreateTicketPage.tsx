import { useLocale } from '../hooks/useLocale'
import { useEffect, useRef, useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AnimatedPage } from '../components/AnimatedPage'
import { Card } from '../components/Card'
import { TicketForm } from '../components/TicketForm'
import { createSingleTicketAiInput } from '../domain/analysisInput'
import { isAutomationJobResponse } from '../domain/automation'
import { useTicketStore } from '../hooks/useTicketStore'
import type { TicketFormValues } from '../types/ticket'
import { requestApi } from '../services/apiClient'

export const CreateTicketPage = () => {
  const { t, locale } = useLocale()
  const { addTicket, data } = useTicketStore()
  const [message, setMessage] = useState('')
  const [createdId, setCreatedId] = useState('')
  const [automation, setAutomation] = useState<'idle' | 'submitting' | 'queued' | 'failed'>('idle')
  const timer = useRef<number | undefined>(undefined)
  const activeTicket = useRef('')
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const handleSubmit = (values: TicketFormValues) => {
    setMessage('')
    setCreatedId('')
    setAutomation('idle')
    activeTicket.current = ''
    window.clearTimeout(timer.current)
    const result = addTicket(values)
    if (!result.ok) return false
    setMessage(result.value.reference)
    setCreatedId(result.value.id)
    activeTicket.current = result.value.id
    setAutomation('idle')
    if (result.value.origin === 'user' && data.dataMode === 'live') {
      setAutomation('submitting')
      try {
        const nextData = { ...data, tickets: [result.value, ...data.tickets] }
        const input = createSingleTicketAiInput(nextData, result.value, locale, t)
        void requestApi('/api/automation/tickets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) })
          .then(async (response) => {
            if (!response.ok || !response.headers.get('content-type')?.toLowerCase().includes('application/json')) throw new Error('automation_unavailable')
            const payload: unknown = await response.json()
            const queued = isAutomationJobResponse(payload, new Set(input.categories.map((item) => item.id))) &&
              payload.ticketId === result.value.id && payload.sourceUpdatedAt === result.value.updatedAt && payload.status !== 'failed'
            if (activeTicket.current === result.value.id) setAutomation(queued ? 'queued' : 'failed')
          })
          .catch(() => { if (activeTicket.current === result.value.id) setAutomation('failed') })
      } catch { setAutomation('failed') }
    }
    timer.current = window.setTimeout(() => setMessage(''), 6000)
    return true
  }

  return (
    <AnimatedPage>
      <Card animated className="form-card">
        <div className="panel-header">
          <div>
            <span className="eyebrow">{t('tickets.newTask')}</span>
            <h2>{t('nav.create')}</h2>
          </div>
        </div>
        {message && (
          <div className="success-message" role="status">
            <CheckCircle2 size={18} />
            <span>{t('tickets.created')} <bdi dir="ltr">{message}</bdi></span>
          </div>
        )}
        {createdId && <p className="automation-create-status" role="status">
          {automation !== 'idle' && <span>{t(`automation.${automation}`)} </span>}
          <Link to={`/tickets/${createdId}`}>{t('automation.openTicket')}</Link>
        </p>}
        <TicketForm onSubmit={handleSubmit} />
      </Card>
    </AnimatedPage>
  )
}

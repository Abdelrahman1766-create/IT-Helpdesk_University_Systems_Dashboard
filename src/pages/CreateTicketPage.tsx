import { useLocale } from '../hooks/useLocale'
import { useEffect, useRef, useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { AnimatedPage } from '../components/AnimatedPage'
import { Card } from '../components/Card'
import { TicketForm } from '../components/TicketForm'
import { useTicketStore } from '../hooks/useTicketStore'
import type { TicketFormValues } from '../types/ticket'

export const CreateTicketPage = () => {
  const { t } = useLocale()
  const { addTicket } = useTicketStore()
  const [message, setMessage] = useState('')
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const handleSubmit = (values: TicketFormValues) => {
    setMessage('')
    window.clearTimeout(timer.current)
    const result = addTicket(values)
    if (!result.ok) return false
    setMessage(result.value.reference)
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
        <TicketForm onSubmit={handleSubmit} />
      </Card>
    </AnimatedPage>
  )
}

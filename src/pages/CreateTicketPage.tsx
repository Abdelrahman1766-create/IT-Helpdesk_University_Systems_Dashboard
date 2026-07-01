import { useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { AnimatedPage } from '../components/AnimatedPage'
import { Card } from '../components/Card'
import { TicketForm } from '../components/TicketForm'
import { useTicketStore } from '../hooks/useTicketStore'
import type { TicketFormValues } from '../types/ticket'

export const CreateTicketPage = () => {
  const { addTicket } = useTicketStore()
  const [message, setMessage] = useState('')

  const handleSubmit = (values: TicketFormValues) => {
    const ticket = addTicket(values)
    setMessage(`Заявка ${ticket.id} успешно создана`)
    window.setTimeout(() => setMessage(''), 3500)
  }

  return (
    <AnimatedPage>
      <Card animated className="form-card">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Новая задача</span>
            <h2>Создать заявку</h2>
          </div>
        </div>
        {message && (
          <div className="success-message">
            <CheckCircle2 size={18} />
            <span>{message}</span>
          </div>
        )}
        <TicketForm onSubmit={handleSubmit} />
      </Card>
    </AnimatedPage>
  )
}

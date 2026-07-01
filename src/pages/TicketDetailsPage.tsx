import { useMemo, useState } from 'react'
import { ArrowLeft, MessageSquarePlus } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { AnimatedPage } from '../components/AnimatedPage'
import { Badge } from '../components/Badge'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Select } from '../components/Select'
import { useTicketStore } from '../hooks/useTicketStore'
import type { TicketStatus } from '../types/ticket'
import { categoryLabels, formatDate, ticketStatusOptions } from '../utils/labels'

export const TicketDetailsPage = () => {
  const { ticketId } = useParams()
  const { tickets, changeStatus, addNote } = useTicketStore()
  const [noteText, setNoteText] = useState('')

  const ticket = useMemo(
    () => tickets.find((currentTicket) => currentTicket.id === ticketId),
    [ticketId, tickets],
  )

  if (!ticket) {
    return (
      <AnimatedPage>
        <Card className="empty-state">
          <h2>Заявка не найдена</h2>
          <p>Возможно, она была удалена или ссылка устарела.</p>
          <Link className="button button-primary button-md" to="/tickets">
            Вернуться к списку
          </Link>
        </Card>
      </AnimatedPage>
    )
  }

  const handleAddNote = () => {
    if (!noteText.trim()) return
    addNote(ticket.id, noteText.trim())
    setNoteText('')
  }

  return (
    <AnimatedPage>
      <Link className="back-link" to="/tickets">
        <ArrowLeft size={18} />
        Назад к заявкам
      </Link>

      <section className="details-grid">
        <Card animated className="details-main">
          <div className="details-header">
            <div>
              <span className="eyebrow">{ticket.id}</span>
              <h2>{ticket.title}</h2>
            </div>
            <div className="details-badges">
              <Badge type="priority" value={ticket.priority} />
              <Badge type="status" value={ticket.status} />
            </div>
          </div>
          <p className="details-description">{ticket.description}</p>
          <div className="info-grid">
            <div>
              <span>Имя заявителя</span>
              <strong>{ticket.requesterName}</strong>
            </div>
            <div>
              <span>Отдел</span>
              <strong>{ticket.department}</strong>
            </div>
            <div>
              <span>Категория</span>
              <strong>{categoryLabels[ticket.category]}</strong>
            </div>
            <div>
              <span>Создана</span>
              <strong>{formatDate(ticket.createdAt)}</strong>
            </div>
            <div>
              <span>Обновлена</span>
              <strong>{formatDate(ticket.updatedAt)}</strong>
            </div>
          </div>
        </Card>

        <Card animated className="details-side">
          <h3>Изменить статус</h3>
          <Select
            label="Статус"
            value={ticket.status}
            onChange={(event) => changeStatus(ticket.id, event.target.value as TicketStatus)}
            options={ticketStatusOptions}
          />
        </Card>
      </section>

      <Card animated className="notes-card">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Локальные комментарии</span>
            <h2>Заметки по заявке</h2>
          </div>
        </div>
        <div className="note-composer">
          <textarea
            className="field-control textarea"
            value={noteText}
            onChange={(event) => setNoteText(event.target.value)}
            placeholder="Добавьте комментарий о диагностике, решении или следующем шаге"
          />
          <Button type="button" onClick={handleAddNote} icon={<MessageSquarePlus size={18} />}>
            Добавить заметку
          </Button>
        </div>
        <div className="notes-list">
          {ticket.notes.length === 0 ? (
            <p className="muted">Пока нет заметок. Добавьте первую запись по этой заявке.</p>
          ) : (
            ticket.notes.map((note) => (
              <div className="note-item" key={note.id}>
                <div>
                  <strong>{note.author}</strong>
                  <span>{formatDate(note.createdAt)}</span>
                </div>
                <p>{note.text}</p>
              </div>
            ))
          )}
        </div>
      </Card>
    </AnimatedPage>
  )
}

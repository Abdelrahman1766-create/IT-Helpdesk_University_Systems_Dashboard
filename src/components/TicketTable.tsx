import { Eye, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Ticket } from '../types/ticket'
import { categoryLabels, formatDate } from '../utils/labels'
import { Badge } from './Badge'
import { Button } from './Button'

interface TicketTableProps {
  tickets: Ticket[]
  onDelete: (ticketId: string) => void
}

export const TicketTable = ({ tickets, onDelete }: TicketTableProps) => {
  const handleDelete = (ticketId: string) => {
    const confirmed = window.confirm('Удалить заявку? Это действие нельзя отменить.')

    if (confirmed) {
      onDelete(ticketId)
    }
  }

  if (tickets.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-icon">0</div>
        <h3>Заявки не найдены</h3>
        <p>Попробуйте изменить поиск или создайте новую заявку для службы поддержки.</p>
        <Link className="button button-primary button-md" to="/tickets/new">
          Создать заявку
        </Link>
      </div>
    )
  }

  return (
    <>
      <div className="table-wrap">
        <table className="ticket-table">
          <thead>
            <tr>
              <th>Заявка</th>
              <th>Заявитель</th>
              <th>Отдел</th>
              <th>Категория</th>
              <th>Приоритет</th>
              <th>Статус</th>
              <th>Дата</th>
              <th aria-label="Действия" />
            </tr>
          </thead>
          <tbody>
            {tickets.map((ticket) => (
              <tr key={ticket.id}>
                <td>
                  <div className="ticket-title-cell">
                    <span>{ticket.id}</span>
                    <strong>{ticket.title}</strong>
                  </div>
                </td>
                <td>{ticket.requesterName}</td>
                <td>{ticket.department}</td>
                <td>{categoryLabels[ticket.category]}</td>
                <td>
                  <Badge type="priority" value={ticket.priority} />
                </td>
                <td>
                  <Badge type="status" value={ticket.status} />
                </td>
                <td>{formatDate(ticket.createdAt)}</td>
                <td>
                  <div className="row-actions">
                    <Link
                      className="icon-button"
                      to={`/tickets/${ticket.id}`}
                      title="Открыть заявку"
                      aria-label="Открыть заявку"
                    >
                      <Eye size={18} />
                    </Link>
                    <Button
                      type="button"
                      variant="ghost"
                      className="icon-button icon-button-danger"
                      onClick={() => handleDelete(ticket.id)}
                      icon={<Trash2 size={18} />}
                      title="Удалить заявку"
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ticket-card-list">
        {tickets.map((ticket) => (
          <article className="ticket-mobile-card" key={ticket.id}>
            <div className="ticket-mobile-header">
              <div>
                <span>{ticket.id}</span>
                <h3>{ticket.title}</h3>
              </div>
              <Badge type="status" value={ticket.status} />
            </div>
            <div className="ticket-mobile-meta">
              <span>{ticket.requesterName}</span>
              <span>{ticket.department}</span>
              <span>{categoryLabels[ticket.category]}</span>
              <span>{formatDate(ticket.createdAt)}</span>
            </div>
            <div className="ticket-mobile-footer">
              <Badge type="priority" value={ticket.priority} />
              <div className="row-actions">
                <Link className="button button-secondary button-sm" to={`/tickets/${ticket.id}`}>
                  <Eye size={17} />
                  <span>Открыть</span>
                </Link>
                <Button
                  type="button"
                  variant="ghost"
                  className="icon-button icon-button-danger"
                  onClick={() => handleDelete(ticket.id)}
                  icon={<Trash2 size={18} />}
                  title="Удалить заявку"
                />
              </div>
            </div>
          </article>
        ))}
      </div>
    </>
  )
}

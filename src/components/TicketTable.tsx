import { Eye, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { ConfirmDialog } from './ConfirmDialog'
import { Link } from 'react-router-dom'
import type { Ticket } from '../types/ticket'
import { useLocale } from '../hooks/useLocale'
import { LocalizedDate } from './LocalizedDate'
import { CategoryTag } from './CategoryTag'
import { Badge } from './Badge'
import { Button } from './Button'

interface TicketTableProps {
  tickets: Ticket[]
  onDelete: (ticketId: string) => void
  locked?: boolean
  filtered?: boolean
  selected?: ReadonlySet<string>
  onSelect?: (id: string, checked: boolean) => void
  onSelectVisible?: () => void
}

export const TicketTable = ({ tickets, onDelete, locked = false, filtered = false, selected, onSelect, onSelectVisible }: TicketTableProps) => {
  const { t, number } = useLocale()
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const handleDelete = (ticketId: string) => {
    setDeleteId(ticketId)
  }

  if (tickets.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-icon">{number(0)}</div>
        <h3>{t(filtered ? 'tickets.noResults' : 'tickets.empty')}</h3>
        <Link className="button button-primary button-md" to="/tickets/new">
          {t('nav.create')}
        </Link>
      </div>
    )
  }

  return (
    <>
      <ConfirmDialog open={deleteId !== null} title={t('tickets.delete')} body={t('tickets.confirmDelete')} confirmLabel={t('tickets.delete')} onCancel={() => setDeleteId(null)} onConfirm={() => { if (deleteId) onDelete(deleteId); setDeleteId(null) }} />
      <div className="table-wrap">
        <table className="ticket-table">
          <thead>
            <tr>
              {onSelect && <th className="selection-cell"><input type="checkbox" aria-label={t('bulk.visible')} checked={tickets.length > 0 && tickets.every((ticket) => selected?.has(ticket.id))} ref={(element) => { if (element) element.indeterminate = tickets.some((ticket) => selected?.has(ticket.id)) && !tickets.every((ticket) => selected?.has(ticket.id)) }} onChange={onSelectVisible} /></th>}
              <th>{t('tickets.ticket')}</th>
              <th>{t('field.requesterColumn')}</th>
              <th>{t('field.department')}</th>
              <th>{t('field.category')}</th>
              <th>{t('field.priority')}</th>
              <th>{t('field.status')}</th>
              <th>{t('field.date')}</th>
              <th aria-label={t('field.actions')} />
            </tr>
          </thead>
          <tbody>
            {tickets.map((ticket) => (
              <tr key={ticket.id}>
                {onSelect && <td className="selection-cell"><input type="checkbox" aria-label={t('bulk.select', { reference: ticket.reference })} checked={selected?.has(ticket.id) ?? false} onChange={(event) => onSelect(ticket.id, event.target.checked)} /></td>}
                <td>
                  <div className="ticket-title-cell">
                    <span><bdi dir="ltr">{ticket.reference}</bdi></span>
                    {ticket.origin === 'legacy' && <span className="ticket-origin">{t('tickets.existing')}</span>}
                    <strong dir="auto">{ticket.title}</strong>
                  </div>
                </td>
                <td><bdi>{ticket.requesterName}</bdi></td>
                <td><bdi>{ticket.department}</bdi></td>
                <td><CategoryTag id={ticket.category} /></td>
                <td>
                  <Badge type="priority" value={ticket.priority} />
                </td>
                <td>
                  <Badge type="status" value={ticket.status} />
                </td>
                <td><LocalizedDate value={ticket.createdAt} /></td>
                <td>
                  <div className="row-actions">
                    <Link
                      className="icon-button"
                      to={`/tickets/${ticket.id}`}
                      title={t('tickets.open')}
                      aria-label={t('tickets.open')}
                    >
                      <Eye size={18} />
                    </Link>
                    <Button
                      type="button"
                      variant="ghost"
                      className="icon-button icon-button-danger"
                      onClick={() => handleDelete(ticket.id)}
                      icon={<Trash2 size={18} />}
                      title={t('tickets.delete')}
                      disabled={locked}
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
            {onSelect && <label className="row-check ticket-mobile-selection"><input type="checkbox" checked={selected?.has(ticket.id) ?? false} onChange={(event) => onSelect(ticket.id, event.target.checked)} />{t('bulk.select', { reference: ticket.reference })}</label>}
            <div className="ticket-mobile-header">
              <div>
                <span><bdi dir="ltr">{ticket.reference}</bdi></span>
                {ticket.origin === 'legacy' && <span className="ticket-origin">{t('tickets.existing')}</span>}
                <h3 dir="auto">{ticket.title}</h3>
              </div>
              <Badge type="status" value={ticket.status} />
            </div>
            <div className="ticket-mobile-meta">
              <span><bdi>{ticket.requesterName}</bdi></span>
              <span><bdi>{ticket.department}</bdi></span>
              <span><CategoryTag id={ticket.category} /></span>
              <span><LocalizedDate value={ticket.createdAt} /></span>
            </div>
            <div className="ticket-mobile-footer">
              <Badge type="priority" value={ticket.priority} />
              <div className="row-actions">
                <Link className="button button-secondary button-sm" to={`/tickets/${ticket.id}`}>
                  <Eye size={17} />
                  <span>{t('tickets.view')}</span>
                </Link>
                <Button
                  type="button"
                  variant="ghost"
                  className="icon-button icon-button-danger"
                  onClick={() => handleDelete(ticket.id)}
                  icon={<Trash2 size={18} />}
                  title={t('tickets.delete')}
                  disabled={locked}
                />
              </div>
            </div>
          </article>
        ))}
      </div>
    </>
  )
}

import { useMemo, useState } from 'react'
import { ArchiveRestore, ArrowLeft, MessageSquarePlus } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { AnimatedPage } from '../components/AnimatedPage'
import { Badge } from '../components/Badge'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Select } from '../components/Select'
import { useTicketStore } from '../hooks/useTicketStore'
import { ticketStatusOptions } from '../utils/labels'
import { CategoryTag } from '../components/CategoryTag'
import { useLocale } from '../hooks/useLocale'
import { LocalizedDate } from '../components/LocalizedDate'
import { requesterLabel } from '../data/workspaceMessages'
import { AiAnalysisPanel } from '../components/AiAnalysisPanel'

export const TicketDetailsPage = () => {
  const { t, locale } = useLocale()
  const { ticketId } = useParams()
  const { tickets, allTickets, changeStatus, addNote, workspace, locked, setDataMode, bulkChange, revision } = useTicketStore()
  const [noteText, setNoteText] = useState('')
  const [message, setMessage] = useState<'notes.saved' | 'tickets.statusSaved' | null>(null)

  const matches = useMemo(
    () => tickets.filter((currentTicket) => currentTicket.id === ticketId || currentTicket.reference === ticketId),
    [ticketId, tickets],
  )
  const ticket = matches.length === 1 ? matches[0] : undefined

  if (matches.length > 1) return <AnimatedPage><section className="empty-state"><h2>{t('tickets.ambiguous')}</h2><p>{t('tickets.ambiguousBody')}</p>{matches.map((item) => <Link key={item.id} to={`/tickets/${item.id}`}><bdi dir="ltr">{item.reference}</bdi> · <bdi>{item.title}</bdi></Link>)}</section></AnimatedPage>

  if (!ticket) {
    const otherTicket = allTickets.find((item) => item.id === ticketId || item.reference === ticketId)
    if (otherTicket) return <AnimatedPage><section className="empty-state"><h2>{t('tickets.otherDataset')}</h2><Button disabled={locked} onClick={() => setDataMode(otherTicket.origin === 'demo' ? 'demo' : 'live', locale)}>{t(otherTicket.origin === 'demo' ? 'tickets.openDemo' : 'tickets.openWorking')}</Button></section></AnimatedPage>
    return (
      <AnimatedPage>
        <Card className="empty-state">
          <h2>{t('tickets.notFound')}</h2>
          <p>{t('tickets.notFoundBody')}</p>
          <Link className="button button-primary button-md" to="/tickets">
            {t('tickets.back')}
          </Link>
        </Card>
      </AnimatedPage>
    )
  }

  const handleAddNote = () => {
    if (!noteText.trim()) return
    if (addNote(ticket.id, noteText, 'operator').ok) {
      setNoteText('')
      setMessage('notes.saved')
    }
  }

  return (
    <AnimatedPage>
      <Link className="back-link" to="/tickets">
        <ArrowLeft size={18} className="directional-icon" />
        {t('tickets.back')}
      </Link>

      {ticket.archivedAt && <section className="archive-notice"><div><strong>{t('archive.archived')}</strong><LocalizedDate value={ticket.archivedAt} /></div><Button variant="secondary" disabled={locked} icon={<ArchiveRestore size={18} />} onClick={() => bulkChange([ticket.id], { kind: 'restore' }, revision)}>{t('archive.restore')}</Button></section>}

      <section className="details-grid">
        <Card animated className="details-main">
          <div className="details-header">
            <div>
              <span className="eyebrow"><bdi>{ticket.reference}</bdi></span>
              <h2 dir="auto">{ticket.title}</h2>
            </div>
            <div className="details-badges">
              <Badge type="priority" value={ticket.priority} />
              <Badge type="status" value={ticket.status} />
            </div>
          </div>
          <p className="details-description" dir="auto">{ticket.description}</p>
          <div className="info-grid">
            <div>
              <span>{workspace ? requesterLabel(workspace.templateId, t) : t('field.requester')}</span>
              <strong><bdi>{ticket.requesterName}</bdi></strong>
            </div>
            <div>
              <span>{t('field.department')}</span>
              <strong><bdi>{ticket.department}</bdi></strong>
            </div>
            <div>
              <span>{t('field.category')}</span>
              <strong><CategoryTag id={ticket.category} /></strong>
            </div>
            <div>
              <span>{t('field.created')}</span>
              <strong><LocalizedDate value={ticket.createdAt} /></strong>
            </div>
            <div>
              <span>{t('field.updated')}</span>
              <strong><LocalizedDate value={ticket.updatedAt} /></strong>
            </div>
          </div>
        </Card>

        <Card animated className="details-side">
          <h3>{t('tickets.changeStatus')}</h3>
          <Select
            label={t('field.status')}
            value={ticket.status}
            onValueChange={(status) => { if (changeStatus(ticket.id, status).ok) setMessage('tickets.statusSaved') }}
            disabled={locked}
            options={ticketStatusOptions(t)}
          />
        </Card>
      </section>

      <AiAnalysisPanel key={`${ticket.id}-${locale}`} ticket={ticket} />

      <Card animated className="notes-card">
        <div className="panel-header">
          <div>
            <span className="eyebrow">{t('notes.local')}</span>
            <h2>{t('notes.title')}</h2>
          </div>
        </div>
        <div className="note-composer">
          <label className="field-label" htmlFor="ticket-note">{t('notes.new')}</label>
          <textarea
            id="ticket-note"
            maxLength={5000}
            dir="auto"
            className="field-control textarea"
            value={noteText}
            onChange={(event) => setNoteText(event.target.value)}
            placeholder={t('notes.placeholder')}
          />
          <Button type="button" disabled={locked || !noteText.trim()} onClick={handleAddNote} icon={<MessageSquarePlus size={18} />}>
            {t('notes.add')}
          </Button>
        </div>
        <p className="inline-success" role="status">{message ? t(message) : ''}</p>
        <div className="notes-list">
          {ticket.notes.length === 0 ? (
            <p className="muted">{t('notes.empty')}</p>
          ) : (
            ticket.notes.map((note) => (
              <div className="note-item" key={note.id}>
                <div>
                  <strong><bdi>{note.author === 'operator' ? t('notes.operator') : note.author}</bdi></strong>
                  <span><LocalizedDate value={note.createdAt} /></span>
                </div>
                <p dir="auto">{note.text}</p>
              </div>
            ))
          )}
        </div>
      </Card>
    </AnimatedPage>
  )
}

import { useLocale } from '../hooks/useLocale'
import { lazy, Suspense, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, Download, FileJson, RotateCcw, Search } from 'lucide-react'
import { AnimatedPage } from '../components/AnimatedPage'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Input } from '../components/Input'
import { Select } from '../components/Select'
import { TicketTable } from '../components/TicketTable'
import { useTicketStore } from '../hooks/useTicketStore'
import type { TicketPriority, TicketStatus } from '../types/ticket'
import { ticketPriorityOptions, ticketStatusOptions } from '../utils/labels'
import { selectTickets } from '../domain/tickets'
import { BulkToolbar } from '../components/BulkToolbar'
import type { ExportScope } from '../types/dataExchange'

const ExportDialog = lazy(() => import('../components/data-management/ExportDialog').then((module) => ({ default: module.ExportDialog })))
const PAGE_SIZE = 25

type StatusFilter = TicketStatus | 'all'
type PriorityFilter = TicketPriority | 'all'
type SortOrder = 'newest' | 'oldest'

const TicketsWorkspace = () => {
  const { t, number } = useLocale()
  const { tickets, deleteTicket, locked } = useTicketStore()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [priority, setPriority] = useState<PriorityFilter>('all')
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest')
  const [archive, setArchive] = useState<'active' | 'archived'>('active')
  const [selection, setSelection] = useState<string[]>([])
  const [page, setPage] = useState(0)
  const [exporting, setExporting] = useState<{ ai: boolean; scope: ExportScope } | null>(null)
  const changedFilters = () => { setSelection([]); setPage(0) }

  const hasActiveFilters =
    query.trim().length > 0 || status !== 'all' || priority !== 'all' || sortOrder !== 'newest' || archive !== 'active'

  const resetFilters = () => {
    setQuery('')
    setStatus('all')
    setPriority('all')
    setSortOrder('newest')
    setArchive('active'); changedFilters()
  }

  const filteredTickets = useMemo(() => {
    return selectTickets(tickets, { query, status, priority, sortOrder, archive })
  }, [priority, query, sortOrder, status, tickets, archive])
  const currentPage = Math.min(page, Math.max(0, Math.ceil(filteredTickets.length / PAGE_SIZE) - 1))
  const visible = filteredTickets.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE)
  const selected = filteredTickets.filter((ticket) => selection.includes(ticket.id))
  const selectedIds = new Set(selected.map((ticket) => ticket.id))
  const selectVisible = () => setSelection(visible.every((ticket) => selectedIds.has(ticket.id)) ? selection.filter((id) => !visible.some((ticket) => ticket.id === id)) : [...new Set([...selection, ...visible.map((ticket) => ticket.id)])])

  return (
    <AnimatedPage>
      <div className="page-intro">
        <div>
          <span className="eyebrow">{t('tickets.queue')}</span>
          <h2>{t('nav.tickets')}</h2>
        </div>
        <div className="data-actions"><Button variant="secondary" icon={<Download size={18} />} onClick={() => setExporting({ ai: false, scope: 'filtered' })}>{t('data.export')}</Button><Button variant="secondary" icon={<FileJson size={18} />} onClick={() => setExporting({ ai: true, scope: selected.length ? 'selected' : 'filtered' })}>{t('data.ai')}</Button></div>
      </div>

      <Card className="filters-panel">
        <Input
          label={t('tickets.search')}
          value={query}
          onChange={(event) => { setQuery(event.target.value); changedFilters() }}
          placeholder={t('tickets.searchPlaceholder')}
        />
        <Select
          label={t('field.status')}
          value={status}
          onValueChange={(value) => { setStatus(value); changedFilters() }}
          options={[
            { value: 'all', label: t('tickets.allStatuses') },
            ...ticketStatusOptions(t),
          ]}
        />
        <Select
          label={t('field.priority')}
          value={priority}
          onValueChange={(value) => { setPriority(value); changedFilters() }}
          options={[
            { value: 'all', label: t('tickets.allPriorities') },
            ...ticketPriorityOptions(t),
          ]}
        />
        <Select
          label={t('tickets.sort')}
          value={sortOrder}
          onValueChange={(value) => { setSortOrder(value); changedFilters() }}
          options={[
            { value: 'newest', label: t('tickets.newest') },
            { value: 'oldest', label: t('tickets.oldest') },
          ]}
        />
        <Select label={t('archive.view')} value={archive} onValueChange={(value) => { setArchive(value); changedFilters() }} options={[{ value: 'active', label: t('archive.active') }, { value: 'archived', label: t('archive.archived') }]} />
        <div className="search-count">
          <Search size={18} />
          <span>{t('tickets.found', { total: number(filteredTickets.length) })}</span>
        </div>
        <Button
          type="button"
          variant="secondary"
          onClick={resetFilters}
          disabled={!hasActiveFilters}
          icon={<RotateCcw size={18} />}
        >
          {t('tickets.reset')}
        </Button>
      </Card>

      <BulkToolbar key={archive} selected={selected} filtered={filteredTickets} visible={visible} archived={archive === 'archived'} onSelect={setSelection} onExport={() => setExporting({ ai: false, scope: 'selected' })} />

      <Card animated className="table-card">
        <TicketTable tickets={visible} onDelete={deleteTicket} locked={locked} filtered={hasActiveFilters} selected={selectedIds} onSelect={(id, checked) => setSelection((current) => checked ? [...new Set([...current, id])] : current.filter((item) => item !== id))} onSelectVisible={selectVisible} />
      </Card>
      {filteredTickets.length > PAGE_SIZE && <div className="data-pagination"><Button variant="ghost" title={t('data.back')} icon={<ArrowLeft size={18} className="directional-icon" />} disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)} /><span>{t('data.page', { page: number(currentPage + 1), total: number(Math.ceil(filteredTickets.length / PAGE_SIZE)) })}</span><Button variant="ghost" title={t('data.next')} icon={<ArrowRight size={18} className="directional-icon" />} disabled={(currentPage + 1) * PAGE_SIZE >= filteredTickets.length} onClick={() => setPage(currentPage + 1)} /></div>}
      {exporting && <Suspense fallback={<p role="status">{t('data.processing')}</p>}><ExportDialog ai={exporting.ai} initialScope={exporting.scope} selectedIds={[...selectedIds]} filteredIds={filteredTickets.map((ticket) => ticket.id)} onClose={() => setExporting(null)} /></Suspense>}
    </AnimatedPage>
  )
}

export const TicketsPage = () => {
  const { dataMode } = useTicketStore()
  return <TicketsWorkspace key={dataMode} />
}

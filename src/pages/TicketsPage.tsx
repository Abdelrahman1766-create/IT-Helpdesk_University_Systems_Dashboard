import { useMemo, useState } from 'react'
import { RotateCcw, Search } from 'lucide-react'
import { AnimatedPage } from '../components/AnimatedPage'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Input } from '../components/Input'
import { Select } from '../components/Select'
import { TicketTable } from '../components/TicketTable'
import { useTicketStore } from '../hooks/useTicketStore'
import type { TicketPriority, TicketStatus } from '../types/ticket'
import { ticketPriorityOptions, ticketStatusOptions } from '../utils/labels'

type StatusFilter = TicketStatus | 'all'
type PriorityFilter = TicketPriority | 'all'
type SortOrder = 'newest' | 'oldest'

export const TicketsPage = () => {
  const { tickets, deleteTicket } = useTicketStore()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [priority, setPriority] = useState<PriorityFilter>('all')
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest')

  const hasActiveFilters =
    query.trim().length > 0 || status !== 'all' || priority !== 'all' || sortOrder !== 'newest'

  const resetFilters = () => {
    setQuery('')
    setStatus('all')
    setPriority('all')
    setSortOrder('newest')
  }

  const filteredTickets = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()

    return tickets
      .filter((ticket) => {
        const matchesQuery =
          ticket.title.toLowerCase().includes(normalizedQuery) ||
          ticket.requesterName.toLowerCase().includes(normalizedQuery) ||
          ticket.department.toLowerCase().includes(normalizedQuery)
        const matchesStatus = status === 'all' || ticket.status === status
        const matchesPriority = priority === 'all' || ticket.priority === priority

        return matchesQuery && matchesStatus && matchesPriority
      })
      .sort((a, b) => {
        const first = new Date(a.createdAt).getTime()
        const second = new Date(b.createdAt).getTime()
        return sortOrder === 'newest' ? second - first : first - second
      })
  }, [priority, query, sortOrder, status, tickets])

  return (
    <AnimatedPage>
      <div className="page-intro">
        <div>
          <span className="eyebrow">Очередь поддержки</span>
          <h2>Заявки</h2>
        </div>
        <p>
          Используйте поиск и фильтры, чтобы быстро найти обращение по теме,
          заявителю, отделу, статусу или приоритету.
        </p>
      </div>

      <Card className="filters-panel">
        <Input
          label="Поиск"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Название, заявитель или отдел"
        />
        <Select
          label="Статус"
          value={status}
          onChange={(event) => setStatus(event.target.value as StatusFilter)}
          options={[
            { value: 'all', label: 'Все статусы' },
            ...ticketStatusOptions,
          ]}
        />
        <Select
          label="Приоритет"
          value={priority}
          onChange={(event) => setPriority(event.target.value as PriorityFilter)}
          options={[
            { value: 'all', label: 'Все приоритеты' },
            ...ticketPriorityOptions,
          ]}
        />
        <Select
          label="Сортировка"
          value={sortOrder}
          onChange={(event) => setSortOrder(event.target.value as SortOrder)}
          options={[
            { value: 'newest', label: 'Сначала новые' },
            { value: 'oldest', label: 'Сначала старые' },
          ]}
        />
        <div className="search-count">
          <Search size={18} />
          <span>Найдено: {filteredTickets.length}</span>
        </div>
        <Button
          type="button"
          variant="secondary"
          onClick={resetFilters}
          disabled={!hasActiveFilters}
          icon={<RotateCcw size={18} />}
        >
          Сбросить
        </Button>
      </Card>

      <Card animated className="table-card">
        <TicketTable tickets={filteredTickets} onDelete={deleteTicket} />
      </Card>
    </AnimatedPage>
  )
}

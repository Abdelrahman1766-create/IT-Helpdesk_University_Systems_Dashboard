import { useState } from 'react'
import { Archive, CheckCheck, Download, RotateCcw, X } from 'lucide-react'
import type { Ticket } from '../types/ticket'
import type { BulkAction } from '../domain/bulkActions'
import { useTicketStore } from '../hooks/useTicketStore'
import { useLocale } from '../hooks/useLocale'
import { ticketPriorityOptions, ticketStatusOptions, workspaceCategoryOptions, workspaceDepartmentOptions } from '../utils/labels'
import { Button } from './Button'
import { Select } from './Select'
import { ConfirmDialog } from './ConfirmDialog'

type ActionKind = BulkAction['kind']
export const BulkToolbar = ({ selected, filtered, visible, archived, onSelect, onExport }: { selected: readonly Ticket[]; filtered: readonly Ticket[]; visible: readonly Ticket[]; archived: boolean; onSelect: (ids: string[]) => void; onExport: () => void }) => {
  const { t, number } = useLocale()
  const store = useTicketStore()
  const [kind, setKind] = useState<ActionKind>(archived ? 'restore' : 'status')
  const [value, setValue] = useState('open')
  const [pending, setPending] = useState<{ ids: string[]; action: BulkAction; revision: string } | null>(null)
  const [saved, setSaved] = useState(false)
  if (!store.workspace) return null
  const categories = workspaceCategoryOptions(store.workspace, store.allTickets, t)
  const departments = workspaceDepartmentOptions(store.workspace, store.allTickets, t)
  const options = kind === 'status' ? ticketStatusOptions(t) : kind === 'priority' ? ticketPriorityOptions(t) : kind === 'category' ? categories : departments
  const chosen = options.some((item) => item.value === value) ? value : options[0]?.value ?? ''
  const prepare = () => {
    let action: BulkAction
    if (kind === 'status') action = { kind, value: chosen === 'resolved' ? 'resolved' : chosen === 'in-progress' ? 'in-progress' : 'open' }
    else if (kind === 'priority') action = { kind, value: chosen === 'high' ? 'high' : chosen === 'medium' ? 'medium' : 'low' }
    else if (kind === 'category') action = { kind, value: chosen }
    else if (kind === 'department') action = { kind, value: chosen, label: departments.find((item) => item.value === chosen)?.label ?? '' }
    else action = { kind }
    setSaved(false); setPending({ ids: selected.map((ticket) => ticket.id), action, revision: store.revision })
  }
  return <section className="bulk-toolbar" aria-label={t('bulk.action')}>
    <div className="bulk-selection-actions">
      <Button variant="secondary" size="sm" icon={<CheckCheck size={16} />} disabled={!visible.length} onClick={() => { setSaved(false); onSelect([...new Set([...selected.map((ticket) => ticket.id), ...visible.map((ticket) => ticket.id)])]) }}>{t('bulk.visible')}</Button>
      <Button variant="ghost" size="sm" disabled={!filtered.length} onClick={() => { setSaved(false); onSelect(filtered.map((ticket) => ticket.id)) }}>{t('bulk.filtered')}</Button>
      <Button variant="ghost" size="sm" icon={<X size={16} />} disabled={!selected.length} onClick={() => onSelect([])}>{t('bulk.clear')}</Button>
      <strong aria-live="polite">{t('bulk.count', { count: number(selected.length) })}</strong>
    </div>
    {selected.length > 0 && <>
      <details className="selection-review"><summary>{t('data.review')}</summary><ul>{selected.map((ticket) => <li key={ticket.id}><bdi dir="ltr">{ticket.reference}</bdi> · <bdi>{ticket.title}</bdi></li>)}</ul></details>
      <div className="bulk-edit-controls">
        <Select label={t('bulk.action')} value={kind} onValueChange={(next) => { setKind(next); setValue(''); setSaved(false) }} options={[
          { value: 'status', label: t('field.status') }, { value: 'priority', label: t('field.priority') }, { value: 'category', label: t('field.category') },
          { value: 'department', label: t('field.department') }, { value: archived ? 'restore' : 'archive', label: t(archived ? 'archive.restore' : 'archive.archive') },
        ]} />
        {kind !== 'archive' && kind !== 'restore' && <Select label={t(kind === 'category' ? 'field.category' : kind === 'department' ? 'field.department' : kind === 'priority' ? 'field.priority' : 'field.status')} value={chosen} options={options} onValueChange={(next) => { setValue(next); setSaved(false) }} />}
        <Button icon={kind === 'archive' ? <Archive size={17} /> : <RotateCcw size={17} />} disabled={store.locked || ((kind === 'category' || kind === 'department') && !chosen)} onClick={prepare}>{t('bulk.apply')}</Button>
        <Button variant="secondary" icon={<Download size={17} />} onClick={onExport}>{t('data.export')}</Button>
      </div>
    </>}
    {saved && <p className="inline-success" role="status">{t('bulk.saved')}</p>}
    <ConfirmDialog open={pending !== null} title={t('bulk.confirm')} body={t('bulk.warning', { count: number(pending?.ids.length ?? 0) })} confirmLabel={t('bulk.apply')} onCancel={() => setPending(null)} onConfirm={() => {
      if (!pending) return
      const result = store.bulkChange(pending.ids, pending.action, pending.revision)
      setPending(null); setSaved(result.ok)
      if (result.ok) onSelect([])
    }} />
  </section>
}

import { useMemo, useState } from 'react'
import { Download, Eye, LoaderCircle } from 'lucide-react'
import { useTicketStore } from '../../hooks/useTicketStore'
import { useLocale } from '../../hooks/useLocale'
import { createTicketExchange, dataFilename } from '../../domain/exportData'
import { createAiInput } from '../../domain/aiContract'
import { DataError, type DataErrorCode } from '../../domain/dataLimits'
import type { ExportScope } from '../../types/dataExchange'
import type { SupportedLocale } from '../../types/locale'
import { supportedLocales } from '../../types/locale'
import { languageNames } from '../../i18n/preferences'
import { downloadText } from '../../utils/download'
import { Button } from '../Button'
import { Select } from '../Select'
import { Modal } from './Modal'

interface ExportDialogProps {
  onClose: () => void
  ai?: boolean
  filteredIds?: readonly string[]
  selectedIds?: readonly string[]
  initialScope?: ExportScope
}
export const ExportDialog = ({ onClose, ai = false, filteredIds, selectedIds, initialScope = 'all' }: ExportDialogProps) => {
  const { data, tickets, dataMode } = useTicketStore()
  const { t, number, locale } = useLocale()
  const [scope, setScope] = useState<ExportScope>(initialScope)
  const [format, setFormat] = useState<'json' | 'csv'>('json')
  const [includeNotes, setIncludeNotes] = useState(false)
  const [excludePersonal, setExcludePersonal] = useState(ai)
  const [outputLanguage, setOutputLanguage] = useState<SupportedLocale>(locale)
  const [preview, setPreview] = useState('')
  const [filename, setFilename] = useState('')
  const [error, setError] = useState<DataErrorCode | null>(null)
  const [busy, setBusy] = useState(false)
  const [downloaded, setDownloaded] = useState(false)
  const records = useMemo(() => {
    if (scope === 'all') return tickets.filter((ticket) => !ai || !ticket.archivedAt)
    const byId = new Map(tickets.map((ticket) => [ticket.id, ticket]))
    return (scope === 'selected' ? selectedIds ?? [] : filteredIds ?? []).flatMap((id) => { const ticket = byId.get(id); return ticket ? [ticket] : [] })
  }, [tickets, scope, ai, filteredIds, selectedIds])
  const clearPreview = () => { setPreview(''); setDownloaded(false); setError(null) }
  const prepare = async () => {
    setBusy(true); setError(null); setDownloaded(false)
    try {
      const exchange = createTicketExchange(data, records, { includeNotes, excludePersonal })
      const content = ai ? JSON.stringify(createAiInput(exchange, outputLanguage), null, 2) : format === 'csv' ? (await import('../../services/csvService')).serializeCsv(exchange) : JSON.stringify(exchange, null, 2)
      setPreview(content)
      setFilename(dataFilename(ai ? 'ai-input' : 'tickets', ai ? 'json' : format, exchange.exportedAt))
    } catch (caught) { setError(caught instanceof DataError ? caught.code : 'malformed') }
    finally { setBusy(false) }
  }
  return <Modal title={t(ai ? 'data.ai' : 'data.export')} onClose={onClose}>
    <p className="dataset-label">{t('workspace.dataset')}: <strong>{t(dataMode === 'live' ? 'workspace.live' : 'workspace.demoTickets')}</strong></p>
    <div className="form-grid" onChange={clearPreview}>
      {!ai && <Select disabled={busy} label={t('data.format')} value={format} onValueChange={setFormat} options={[{ value: 'json', label: 'JSON' }, { value: 'csv', label: 'CSV' }]} />}
      <Select disabled={busy} label={t('data.scope')} value={scope} onValueChange={setScope} options={[
        { value: 'all', label: t(ai ? 'data.allActive' : 'data.all') },
        ...(filteredIds ? [{ value: 'filtered' as const, label: t('data.filtered') }] : []),
        ...(selectedIds ? [{ value: 'selected' as const, label: t('data.selected') }] : []),
      ]} />
      {ai && <Select disabled={busy} label={t('data.outputLanguage')} value={outputLanguage} onValueChange={setOutputLanguage} options={supportedLocales.map((language) => ({ value: language, label: languageNames[language] }))} />}
    </div>
    <div className="data-options" onChange={clearPreview}>
      <label><input type="checkbox" disabled={busy} checked={includeNotes} onChange={(event) => setIncludeNotes(event.target.checked)} />{t('data.includeNotes')}</label>
      <label><input type="checkbox" disabled={busy} checked={excludePersonal} onChange={(event) => setExcludePersonal(event.target.checked)} />{t('data.excludePersonal')}</label>
    </div>
    <p className="data-warning">{t('data.privacy')}{includeNotes && <> {t('data.notesWarning')}</>}</p>
    {excludePersonal && !ai && <p className="data-hint">{t('data.redactedImport')}</p>}
    {ai && <p className="data-hint">{t('data.noAi')}</p>}
    <p aria-live="polite">{t('data.count', { count: number(records.length) })}</p>
    {!records.length && <p className="data-hint">{t('data.error.no_records')}</p>}
    {error && <p role="alert" className="field-error">{t(`data.error.${error}`)}</p>}
    {preview && <section><h3>{t('data.exactPreview')}</h3><pre className="data-preview" dir="auto" tabIndex={0}>{preview}</pre></section>}
    {downloaded && <p className="inline-success" role="status">{t('data.ready')}</p>}
    <div className="dialog-actions">
      <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
      {!preview ? <Button disabled={busy || records.length === 0} onClick={() => void prepare()} icon={busy ? <LoaderCircle size={18} className="spin" /> : <Eye size={18} />}>{t(busy ? 'data.processing' : 'data.preview')}</Button> :
        <Button onClick={() => { downloadText(filename, preview, !ai && format === 'csv' ? 'text/csv;charset=utf-8' : undefined); setDownloaded(true) }} icon={<Download size={18} />}>{t('data.download')}</Button>}
    </div>
  </Modal>
}

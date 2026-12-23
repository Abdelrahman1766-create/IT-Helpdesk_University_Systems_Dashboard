import { useState } from 'react'
import { ArrowLeft, ArrowRight, Download, Upload } from 'lucide-react'
import { useLocale } from '../../hooks/useLocale'
import { useTicketStore } from '../../hooks/useTicketStore'
import type { ColumnMapping, DuplicateStrategy, ImportDocument, ImportReview, ImportSummary } from '../../types/dataExchange'
import { DataError, type DataErrorCode } from '../../domain/dataLimits'
import { importIssuesFor, prepareImport } from '../../domain/importValidation'
import { dataFilename } from '../../domain/exportData'
import { sampleExchange } from '../../domain/samples'
import { csvFields, mapCsv, parseCsv, serializeCsv, serializeIssues, type CsvDocument } from '../../services/csvService'
import { parseTicketJson, readLocalFile } from '../../services/jsonService'
import { downloadText } from '../../utils/download'
import type { MessageKey } from '../../i18n/catalogs'
import { Button } from '../Button'
import { Select } from '../Select'
import { ConfirmDialog } from '../ConfirmDialog'
import { FileDrop } from './FileDrop'
import { DefinitionMapping } from './DefinitionMapping'
import { resolveDefinitions, type DefinitionChoices } from '../../domain/definitionMappings'

const fieldKeys: Record<typeof csvFields[number], MessageKey> = {
  id: 'data.identifier', reference: 'data.reference', origin: 'data.origin', requesterName: 'field.requester', department: 'field.department', departmentId: 'data.departmentId',
  title: 'field.title', category: 'field.category', priority: 'field.priority', status: 'field.status', description: 'field.description', createdAt: 'field.created', updatedAt: 'field.updated', notes: 'data.notes', archivedAt: 'data.archivedAt',
}
const PAGE_SIZE = 25
export const ImportWizard = () => {
  const store = useTicketStore()
  const { data, dataMode, locked } = store
  const { t, number } = useLocale()
  const [document, setDocument] = useState<ImportDocument | null>(null)
  const [csv, setCsv] = useState<CsvDocument | null>(null)
  const [mapping, setMapping] = useState<ColumnMapping>({})
  const [definitions, setDefinitions] = useState<DefinitionChoices>({})
  const [review, setReview] = useState<ImportReview | null>(null)
  const [summary, setSummary] = useState<ImportSummary | null>(null)
  const [filename, setFilename] = useState('')
  const [error, setError] = useState<DataErrorCode | null>(null)
  const [busy, setBusy] = useState(false)
  const [strategy, setStrategy] = useState<DuplicateStrategy>('skip')
  const [validOnly, setValidOnly] = useState(false)
  const [crossDataset, setCrossDataset] = useState(false)
  const [selectedRows, setSelectedRows] = useState<number[]>([])
  const [confirm, setConfirm] = useState(false)
  const [page, setPage] = useState(0)
  const reset = () => { setDocument(null); setCsv(null); setReview(null); setSummary(null); setError(null); setDefinitions({}); setFilename(''); setValidOnly(false); setCrossDataset(false); setSelectedRows([]); setStrategy('skip'); setPage(0) }
  const load = async (file: File) => {
    reset(); setBusy(true)
    try {
      const content = await readLocalFile(file, ['csv', 'json'])
      if (file.name.toLowerCase().endsWith('.csv')) {
        const parsed = parseCsv(content); setCsv(parsed)
        setMapping(Object.fromEntries(csvFields.map((field) => [field, parsed.headers.includes(field) ? field : ''])))
      } else setDocument(parseTicketJson(content))
      setFilename(file.name)
    } catch (caught) { setError(caught instanceof DataError ? caught.code : 'malformed') }
    finally { setBusy(false) }
  }
  const getDocument = () => csv ? mapCsv(csv, mapping) : document
  let mappingDocument: ImportDocument | null = null
  try { mappingDocument = getDocument() } catch { /* Mapping errors are shown on the Continue action. */ }
  const preview = () => {
    setError(null)
    try {
      const incoming = getDocument()
      if (!incoming) throw new DataError('no_records')
      const next = prepareImport(incoming, data, resolveDefinitions(incoming, data, definitions))
      setReview(next); setSelectedRows(next.rows.filter((row) => !row.issues.length).map((row) => row.row)); setPage(0)
    } catch (caught) { setError(caught instanceof DataError ? caught.code : 'malformed') }
  }
  const apply = () => {
    if (!review) return
    setConfirm(false)
    const result = store.importTickets(review, { strategy, reviewedRows: selectedRows, validOnly, allowDatasetChange: crossDataset, confirmUpdates: true })
    if (result.ok) { setSummary(result.value); setReview(null); setDocument(null); setCsv(null) }
  }
  const issues = review?.rows.flatMap((row) => importIssuesFor(row, strategy)) ?? []
  const needsCrossDataset = Boolean(review && (review.sourceDataset && review.sourceDataset !== dataMode || review.rows.some((row) => row.otherDataset)))
  const mayImport = review && selectedRows.length > 0 && (!issues.length || validOnly) && (!needsCrossDataset || crossDataset) && (!review.rows.some((row) => row.otherDataset) || strategy === 'clone')
  return <section className="data-workflow" aria-busy={busy}>
    <h2>{t(review ? 'data.review' : document || csv ? 'data.mapping' : 'data.import')}</h2>
    <p className="dataset-label">{t('workspace.dataset')}: <strong>{t(dataMode === 'live' ? 'workspace.live' : 'workspace.demoTickets')}</strong></p>
    {error && <p className="field-error" role="alert">{t(`data.error.${error}`)}</p>}
    {summary && <p className="inline-success" role="status">{t('data.imported', Object.fromEntries(Object.entries(summary).map(([key, value]) => [key, number(value)])))}</p>}
    {!document && !csv && !review && <>
      <FileDrop busy={busy || locked} onFile={(file) => void load(file)} />
      <div className="data-actions">
        <Button variant="secondary" icon={<Download size={17} />} onClick={() => downloadText('helpdesk-sample.csv', serializeCsv(sampleExchange()), 'text/csv;charset=utf-8')}>{t('data.sampleCsv')}</Button>
        <Button variant="secondary" icon={<Download size={17} />} onClick={() => downloadText('helpdesk-sample.json', JSON.stringify(sampleExchange(), null, 2))}>{t('data.sampleJson')}</Button>
      </div>
    </>}
    {(document || csv || review) && <p><bdi>{filename}</bdi></p>}
    {!review && (document || csv) && <>
      {csv && <div className="mapping-grid">{csvFields.map((field) => <Select key={field} label={t(fieldKeys[field])} value={mapping[field] ?? ''} onValueChange={(value) => setMapping((current) => ({ ...current, [field]: value }))} options={[{ value: '', label: t('data.ignoreColumn') }, ...csv.headers.filter((header) => !header.startsWith('_')).map((header) => ({ value: header, label: header }))]} />)}</div>}
      {mappingDocument && <DefinitionMapping document={mappingDocument} data={data} choices={definitions} setChoices={setDefinitions} />}
      <div className="data-actions"><Button variant="secondary" onClick={reset}>{t('data.startOver')}</Button><Button onClick={preview} icon={<ArrowRight size={18} className="directional-icon" />}>{t('data.next')}</Button></div>
    </>}
    {review && <>
      <p role="status">{t('data.validCount', { valid: number(review.rows.length - review.rows.filter((row) => importIssuesFor(row, strategy).length).length), invalid: number(review.rows.filter((row) => importIssuesFor(row, strategy).length).length), existing: number(review.rows.filter((row) => row.existing || row.otherDataset).length) })}</p>
      <Select label={t('data.duplicates')} value={strategy} onValueChange={(next) => { setStrategy(next); setSelectedRows((current) => current.filter((id) => review.rows.some((row) => row.row === id && !importIssuesFor(row, next).length))) }} options={[{ value: 'skip', label: t('data.skip') }, { value: 'clone', label: t('data.clone') }, { value: 'update', label: t('data.update') }]} />
      <div className="data-actions"><Button variant="secondary" onClick={() => setSelectedRows(review.rows.filter((row) => !importIssuesFor(row, strategy).length).map((row) => row.row))}>{t('data.selectValid')}</Button><Button variant="ghost" onClick={() => setSelectedRows([])}>{t('bulk.clear')}</Button></div>
      {issues.length > 0 && <div className="data-options"><label><input type="checkbox" checked={validOnly} onChange={(event) => setValidOnly(event.target.checked)} />{t('data.validOnly')}</label><Button variant="secondary" icon={<Download size={16} />} onClick={() => downloadText(dataFilename('import-errors', 'csv'), serializeIssues(issues), 'text/csv;charset=utf-8')}>{t('data.errorReport')}</Button></div>}
      {needsCrossDataset && <div className="data-options"><p className="data-warning">{t('data.error.dataset_mismatch')}</p><label><input type="checkbox" checked={crossDataset} onChange={(event) => setCrossDataset(event.target.checked)} />{t('data.crossDataset')}</label></div>}
      <div className="data-table-wrap"><table className="data-table"><thead><tr><th>{t('data.row')}</th><th>{t('field.title')}</th><th>{t('data.issues')}</th></tr></thead><tbody>{review.rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((row) => <tr key={row.row}>
        <td><label className="row-check"><input type="checkbox" disabled={importIssuesFor(row, strategy).length > 0} checked={selectedRows.includes(row.row)} aria-label={t('bulk.select', { reference: number(row.row) })} onChange={(event) => setSelectedRows((current) => event.target.checked ? [...current, row.row] : current.filter((id) => id !== row.row))} />{number(row.row)}</label></td>
        <td><strong dir="auto">{row.ticket?.title}</strong><details><summary>{t('data.exactPreview')}</summary><pre className="data-preview" dir="auto">{JSON.stringify(row.ticket, null, 2)}</pre></details>{(row.existing || row.otherDataset) && <details><summary>{t('data.existing')}</summary><pre className="data-preview" dir="auto">{JSON.stringify(store.allTickets.find((ticket) => ticket.id === row.ticket?.id), null, 2)}</pre></details>}</td>
        <td>{importIssuesFor(row, strategy).length ? importIssuesFor(row, strategy).map((issue, index) => <p className="field-error" key={index}>{t(fieldKeys[issue.field as keyof typeof fieldKeys] ?? 'data.field')}: {t(`data.error.${issue.code}`)}</p>) : t(row.existing || row.otherDataset ? 'data.existing' : 'data.valid')}</td>
      </tr>)}</tbody></table></div>
      <div className="data-pagination"><Button variant="ghost" title={t('data.back')} icon={<ArrowLeft size={18} className="directional-icon" />} disabled={page === 0} onClick={() => setPage(page - 1)} /><span>{t('data.page', { page: number(page + 1), total: number(Math.ceil(review.rows.length / PAGE_SIZE)) })}</span><Button variant="ghost" title={t('data.next')} icon={<ArrowRight size={18} className="directional-icon" />} disabled={(page + 1) * PAGE_SIZE >= review.rows.length} onClick={() => setPage(page + 1)} /></div>
      <p>{t('bulk.count', { count: number(selectedRows.length) })}</p>
      <div className="data-actions"><Button variant="secondary" onClick={() => setReview(null)}>{t('data.back')}</Button><Button variant="secondary" onClick={reset}>{t('data.startOver')}</Button><Button disabled={locked || !mayImport} onClick={() => setConfirm(true)} icon={<Upload size={18} />}>{t('data.confirmImport')}</Button></div>
    </>}
    <ConfirmDialog open={confirm} title={t('data.confirmImport')} body={t('data.importWarning')} confirmLabel={t('data.confirmImport')} onCancel={() => setConfirm(false)} onConfirm={apply} />
  </section>
}

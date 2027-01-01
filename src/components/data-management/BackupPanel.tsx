import { useState } from 'react'
import { Download, LoaderCircle, RotateCcw } from 'lucide-react'
import { useTicketStore } from '../../hooks/useTicketStore'
import { useLocale } from '../../hooks/useLocale'
import { useAppTheme } from '../../hooks/useAppTheme'
import { createBackup, parseBackup } from '../../services/backupService'
import { readLocalFile } from '../../services/jsonService'
import { DATA_LIMITS, DataError, type DataErrorCode } from '../../domain/dataLimits'
import { dataFilename } from '../../domain/exportData'
import { templateLabel } from '../../data/workspaceMessages'
import type { WorkspaceBackup } from '../../types/dataExchange'
import { downloadText } from '../../utils/download'
import { Button } from '../Button'
import { LocalizedDate } from '../LocalizedDate'
import { ConfirmDialog } from '../ConfirmDialog'
import { FileDrop } from './FileDrop'
import { isPublicDemo } from '../../config/publicDemo'

export const BackupPanel = () => {
  const { data, revision, restoreBackup, locked } = useTicketStore()
  const { t, locale, number } = useLocale()
  const { theme } = useAppTheme()
  const [backup, setBackup] = useState<WorkspaceBackup | null>(null)
  const [baseRevision, setBaseRevision] = useState(revision)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<DataErrorCode | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [notice, setNotice] = useState<'download' | 'restore' | null>(null)
  const download = async () => {
    setBusy(true); setError(null); setNotice(null)
    try {
      const generated = await createBackup(data, { language: locale, theme })
      downloadText(dataFilename('backup', 'json', generated.createdAt), JSON.stringify(generated, null, 2))
      setNotice('download')
    } catch (caught) { setError(caught instanceof DataError ? caught.code : 'malformed') }
    finally { setBusy(false) }
  }
  const load = async (file: File) => {
    setBusy(true); setError(null); setBackup(null); setNotice(null); setBaseRevision(revision)
    try { setBackup(await parseBackup(await readLocalFile(file, ['json'], DATA_LIMITS.backupFileBytes))) }
    catch (caught) { setError(caught instanceof DataError ? caught.code : 'malformed') }
    finally { setBusy(false) }
  }
  const restore = async () => {
    if (!backup) return
    setConfirm(false); setBusy(true); setNotice(null)
    try {
      const result = await restoreBackup(backup, baseRevision)
      if (result.ok) { setBackup(null); setNotice('restore') }
    } finally { setBusy(false) }
  }
  return <section className="data-workflow" aria-busy={busy}>
    <h2>{t('data.backup')}</h2><p className="data-warning">{t('data.storageWarning')}</p>
    {error && <p className="field-error" role="alert">{t(`data.error.${error}`)}</p>}
    {notice && <p className="inline-success" role="status">{t(notice === 'download' ? 'data.ready' : 'data.restored')}</p>}
    <div className="data-actions"><Button icon={busy ? <LoaderCircle size={18} className="spin" /> : <Download size={18} />} onClick={() => void download()} disabled={busy || locked}>{t('data.backupDownload')}</Button></div>
    {!isPublicDemo && <section className="data-section"><h3>{t('data.restore')}</h3><FileDrop backup busy={busy || locked} onFile={(file) => void load(file)} /></section>}
    {!isPublicDemo && backup && <section className="data-section">
      <dl className="backup-summary">
        <div><dt>{t('data.backupDate')}</dt><dd><LocalizedDate value={backup.createdAt} /></dd></div>
        <div><dt>{t('data.schemaVersion')}</dt><dd>{number(backup.schemaVersion)}</dd></div>
        <div><dt>{t('workspace.organization')}</dt><dd><bdi>{backup.data.workspace?.organizationName ?? t('workspace.unavailable')}</bdi></dd></div>
        <div><dt>{t('workspace.template')}</dt><dd>{backup.data.workspace ? templateLabel(backup.data.workspace.templateId, t) : t('workspace.unavailable')}</dd></div>
        <div><dt>{t('workspace.live')}</dt><dd>{number(backup.data.tickets.length)}</dd></div>
        <div><dt>{t('workspace.demoTickets')}</dt><dd>{number(backup.data.demoTickets.length)}</dd></div>
        <div><dt>{t('catalog.categories')}</dt><dd>{number(backup.data.workspace?.customCategories.length ?? 0)}</dd></div>
        <div><dt>{t('catalog.departments')}</dt><dd>{number(backup.data.workspace?.customDepartments.length ?? 0)}</dd></div>
      </dl>
      <p className="data-warning">{t('data.restoreWarning')}</p>
      <div className="data-actions"><Button variant="secondary" disabled={busy} onClick={() => setBackup(null)}>{t('common.cancel')}</Button><Button disabled={busy || locked} icon={<RotateCcw size={18} />} onClick={() => setConfirm(true)}>{t('data.restore')}</Button></div>
    </section>}
    {!isPublicDemo && <ConfirmDialog open={confirm} title={t('data.restore')} body={t('data.restoreWarning')} confirmLabel={t('data.restore')} onCancel={() => setConfirm(false)} onConfirm={() => void restore()} />}
  </section>
}

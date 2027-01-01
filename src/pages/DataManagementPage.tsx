import { lazy, Suspense, useId, useState } from 'react'
import { DatabaseBackup, Download, FileJson, Upload } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useLocale } from '../hooks/useLocale'
import { useTicketStore } from '../hooks/useTicketStore'
import { AnimatedPage } from '../components/AnimatedPage'
import { Button } from '../components/Button'
import { isPublicDemo } from '../config/publicDemo'

const ImportWizard = lazy(() => import('../components/data-management/ImportWizard').then((module) => ({ default: module.ImportWizard })))
const BackupPanel = lazy(() => import('../components/data-management/BackupPanel').then((module) => ({ default: module.BackupPanel })))
const ExportDialog = lazy(() => import('../components/data-management/ExportDialog').then((module) => ({ default: module.ExportDialog })))

const tabs = [
  { value: 'import', key: 'data.import', icon: Upload }, { value: 'export', key: 'data.export', icon: Download },
  { value: 'backup', key: 'data.backup', icon: DatabaseBackup }, { value: 'ai', key: 'data.ai', icon: FileJson },
] as const
export const DataManagementPage = () => {
  const { t } = useLocale()
  const { workspace, dataMode } = useTicketStore()
  const [search, setSearch] = useSearchParams()
  const requested = tabs.find((tab) => tab.value === search.get('view'))?.value
  const selected = isPublicDemo ? requested === 'backup' ? 'backup' : 'export' : workspace ? requested ?? 'import' : 'backup'
  const [exportOpen, setExportOpen] = useState(false)
  const id = useId()
  const visibleTabs = isPublicDemo ? tabs.filter((tab) => tab.value === 'export' || tab.value === 'backup') : workspace ? tabs : tabs.filter((tab) => tab.value === 'backup')
  return <AnimatedPage>
    <div className="page-intro"><h2>{t('data.nav')}</h2></div>
    <div className="data-tabs" role="tablist" aria-label={t('data.nav')}>{visibleTabs.map((tab, index) => <button type="button" role="tab" key={tab.value} id={`${id}-${tab.value}`} aria-selected={selected === tab.value} aria-controls={`${id}-panel`} tabIndex={selected === tab.value ? 0 : -1} onClick={() => { setExportOpen(false); setSearch({ view: tab.value }) }} onKeyDown={(event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
      event.preventDefault()
      const direction = document.documentElement.dir === 'rtl' ? -1 : 1
      const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? visibleTabs.length - 1 : (index + (event.key === 'ArrowRight' ? direction : -direction) + visibleTabs.length) % visibleTabs.length
      const next = visibleTabs[nextIndex]
      if (next) { setExportOpen(false); setSearch({ view: next.value }); document.getElementById(`${id}-${next.value}`)?.focus() }
    }}><tab.icon size={18} aria-hidden="true" /><span>{t(tab.key)}</span></button>)}</div>
    <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${selected}`} tabIndex={0} key={`${dataMode}:${selected}`}>
      <Suspense fallback={<p role="status">{t('data.processing')}</p>}>
      {selected === 'import' && <ImportWizard />}
      {selected === 'backup' && <BackupPanel />}
      {(selected === 'export' || selected === 'ai') && <section className="data-workflow"><h2>{t(selected === 'ai' ? 'data.ai' : 'data.export')}</h2><p className="dataset-label">{t(dataMode === 'live' ? 'workspace.live' : 'workspace.demoTickets')}</p>{selected === 'ai' && <p className="data-warning">{t('data.noAi')}</p>}<Button icon={selected === 'ai' ? <FileJson size={18} /> : <Download size={18} />} onClick={() => setExportOpen(true)}>{t(selected === 'ai' ? 'data.ai' : 'data.export')}</Button></section>}
      </Suspense>
    </div>
    {exportOpen && <Suspense fallback={<p role="status">{t('data.processing')}</p>}><ExportDialog key={`${dataMode}:${selected}`} ai={selected === 'ai'} onClose={() => setExportOpen(false)} /></Suspense>}
  </AnimatedPage>
}

import { BriefcaseBusiness, FlaskConical } from 'lucide-react'
import { useTicketStore } from '../hooks/useTicketStore'
import { templateLabel } from '../data/workspaceMessages'

import { useLocale } from '../hooks/useLocale'
import { useState } from 'react'
import { createProfessionalDemo } from '../data/professionalDemo'
import type { DataMode } from '../types/workspace'
import { isPublicDemo } from '../config/publicDemo'

export const WorkspaceBar = () => {
  const { t, number, locale } = useLocale()
  const { workspace, dataMode, setDataMode, liveCount, locked, demoCount, allTickets, revision } = useTicketStore()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  if (!workspace) return null
  const switchMode = async (mode: DataMode) => {
    if (busy || mode === dataMode) return
    setBusy(true); setFailed(false)
    try {
      const demo = mode === 'demo' && demoCount === 0 ? await createProfessionalDemo(workspace.templateId, locale, allTickets) : undefined
      setDataMode(mode, locale, demo, revision)
    } catch { setFailed(true) }
    finally { setBusy(false) }
  }
  return (
    <section className={`workspace-bar ${dataMode === 'demo' ? 'workspace-bar-demo' : ''}`} aria-label={t('workspace.dataset')}>
      <div className="workspace-identity"><strong><bdi>{workspace.organizationName}</bdi></strong><span>{templateLabel(workspace.templateId, t)}</span></div>
      {!isPublicDemo && <div className="data-mode-switch" role="group" aria-label={t('workspace.datasetSwitch')}>
        <button type="button" aria-pressed={dataMode === 'live'} disabled={locked || busy} onClick={() => void switchMode('live')}><BriefcaseBusiness size={16} /><span>{t('workspace.liveCount', { total: number(liveCount) })}</span></button>
        <button type="button" aria-pressed={dataMode === 'demo'} disabled={locked || busy} onClick={() => void switchMode('demo')} aria-busy={busy}><FlaskConical size={16} /><span>{t('workspace.demo')}</span></button>
      </div>}
      {dataMode === 'demo' && <span className="demo-label" role="status">{t('workspace.demoData')}</span>}
      {failed && <p role="alert" className="field-error">{t('data.error.malformed')}</p>}
    </section>
  )
}

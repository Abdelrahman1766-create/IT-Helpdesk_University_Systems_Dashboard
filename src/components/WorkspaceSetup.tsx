import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, FlaskConical, Building2, CircleHelp } from 'lucide-react'
import { AnimatedPage } from './AnimatedPage'
import { WorkspaceForm } from './WorkspaceForm'
import { useLocale } from '../hooks/useLocale'
import { useTicketStore } from '../hooks/useTicketStore'
import { createProfessionalDemo } from '../data/professionalDemo'
import { Button } from './Button'
import { isPublicDemo } from '../config/publicDemo'

export const WorkspaceSetup = () => {
  const { t, locale } = useLocale()
  const { saveWorkspace, allTickets, demoCount, locked } = useTicketStore()
  const navigate = useNavigate()
  const [showForm, setShowForm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const tryDemo = async () => {
    if (busy || locked) return
    setBusy(true); setFailed(false)
    try {
      const demo = demoCount === 0 ? await createProfessionalDemo('it-services', locale, allTickets) : undefined
      const result = saveWorkspace({ templateId: 'it-services', organizationName: t('workspace.demoOrganization'), workspaceName: t('workspace.namePlaceholder') }, 'demo', locale, demo)
      if (result.ok) navigate('/dashboard', { replace: true })
      else setFailed(true)
    } catch { setFailed(true) }
    finally { setBusy(false) }
  }
  return (
  <AnimatedPage>
    <section className="workspace-setup">
      <span className="eyebrow">{t('workspace.getStarted')}</span>
      <h2>{t('workspace.setupTitle')}</h2>
      {!showForm ? <div className="workspace-entry-actions">
        <div>
          <Button type="button" icon={<FlaskConical size={18} />} onClick={() => void tryDemo()} disabled={busy || locked} aria-busy={busy}>{t(busy ? 'data.processing' : 'workspace.tryDemo')}</Button>
          <p>{t('workspace.demoIntro')}</p>
        </div>
        {!isPublicDemo && <div>
          <Button type="button" variant="secondary" icon={<Building2 size={18} />} onClick={() => setShowForm(true)} disabled={busy || locked}>{t('workspace.create')}</Button>
          <p>{t('workspace.createIntro')}</p>
        </div>}
        <div>
          <Button type="button" variant="secondary" icon={<CircleHelp size={18} />} onClick={() => navigate('/tour')} disabled={busy || locked}>{t('tour.open')}</Button>
          <p>{t('tour.intro')}</p>
        </div>
      </div> : <div className="workspace-entry-form">
        <Button type="button" variant="ghost" icon={<ArrowLeft size={17} className="directional-icon" />} onClick={() => setShowForm(false)}>{t('workspace.backToOptions')}</Button>
        <WorkspaceForm setup />
      </div>}
      {failed && <p role="alert" className="field-error">{t('workspace.demoFailed')}</p>}
    </section>
  </AnimatedPage>
)
}

import { DatabaseBackup, Info, Moon, Sun } from 'lucide-react'
import { AnimatedPage } from '../components/AnimatedPage'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { ThemeToggle } from '../components/ThemeToggle'
import { useAppTheme } from '../hooks/useAppTheme'
import { useTicketStore } from '../hooks/useTicketStore'
import { WorkspaceForm } from '../components/WorkspaceForm'
import { useLocale } from '../hooks/useLocale'
import { useState } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { CatalogManager } from '../components/CatalogManager'
import { createProfessionalDemo } from '../data/professionalDemo'
import { isPublicDemo } from '../config/publicDemo'

export const SettingsPage = () => {
  const { t, locale } = useLocale()
  const { theme } = useAppTheme()
  const { resetDemo, locked, workspace, allTickets, revision } = useTicketStore()
  const [demoSaved, setDemoSaved] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [busy, setBusy] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const restoreDemo = async () => {
    if (!workspace || busy) return
    setConfirmReset(false); setBusy(true); setDemoSaved(false); setLoadFailed(false)
    try { setDemoSaved(resetDemo(locale, await createProfessionalDemo(workspace.templateId, locale, allTickets), revision).ok) }
    catch { setLoadFailed(true) }
    finally { setBusy(false) }
  }

  const handleResetTickets = () => {
    setConfirmReset(true)
  }

  return (
    <AnimatedPage>
      <ConfirmDialog open={confirmReset} title={t('settings.resetDemoTitle')} body={t('settings.resetConfirm')} confirmLabel={t('settings.resetDemo')} onCancel={() => setConfirmReset(false)} onConfirm={() => void restoreDemo()} />
      {loadFailed && <p role="alert" className="field-error">{t('data.error.malformed')}</p>}
      {!isPublicDemo && <section className="workspace-settings">
        <div className="section-heading"><span className="eyebrow">{t('settings.organization')}</span><h2>{t('nav.workspace')}</h2></div>
        <WorkspaceForm />
      </section>}
      <section className="settings-grid">
        <Card animated className="settings-card">
          <div className="settings-icon">{theme === 'dark' ? <Moon size={22} /> : <Sun size={22} />}</div>
          <div>
            <span className="eyebrow">{t('settings.appearance')}</span>
            <h2>{t('settings.theme')}</h2>
          </div>
          <ThemeToggle />
        </Card>

        <Card animated className="settings-card">
          <div className="settings-icon">
            <Info size={22} />
          </div>
          <div>
            <span className="eyebrow">{t('settings.about')}</span>
            <h2>{t('app.title')}</h2>
            <p>{t('settings.version')}</p><h3>{t('settings.timezone')}</h3><p>{t('settings.timezonePolicy')}</p>
          </div>
        </Card>

        <Card animated className="settings-card">
          <div className="settings-icon">
            <DatabaseBackup size={22} />
          </div>
          <div>
            <span className="eyebrow">{t('settings.demo')}</span>
            <h2>{t('settings.resetDemoTitle')}</h2>
          </div>
          <Button
            type="button"
            variant="secondary"
            className="settings-action"
            onClick={handleResetTickets}
            disabled={locked || busy}
          >
            {t(busy ? 'data.processing' : 'settings.resetDemo')}
          </Button>
        </Card>
      </section>
      <p className="inline-success" role="status">{demoSaved ? t('settings.demoSaved') : ''}</p>
      {!isPublicDemo && <CatalogManager />}
    </AnimatedPage>
  )
}

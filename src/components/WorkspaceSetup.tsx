import { AnimatedPage } from './AnimatedPage'
import { WorkspaceForm } from './WorkspaceForm'
import { useLocale } from '../hooks/useLocale'

export const WorkspaceSetup = () => {
  const { t } = useLocale()
  return (
  <AnimatedPage>
    <section className="workspace-setup">
      <span className="eyebrow">{t('workspace.getStarted')}</span>
      <h2>{t('workspace.setupTitle')}</h2>
      <WorkspaceForm setup />
    </section>
  </AnimatedPage>
)
}

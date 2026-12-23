import { useState, type FormEvent } from 'react'
import { Building2, Check } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { workspaceTemplates } from '../domain/workspace'
import { templateLabel } from '../data/workspaceMessages'
import { useTicketStore } from '../hooks/useTicketStore'
import type { DataMode, WorkspacePreferences } from '../types/workspace'
import { useLocale } from '../hooks/useLocale'
import { Button } from './Button'
import { Input } from './Input'
import { Select } from './Select'
import { createProfessionalDemo } from '../data/professionalDemo'

export const WorkspaceForm = ({ setup = false }: { setup?: boolean }) => {
  const { t, locale } = useLocale()
  const { workspace, saveWorkspace, locked, allTickets } = useTicketStore()
  const navigate = useNavigate()
  const [values, setValues] = useState<WorkspacePreferences>(() => workspace ?? {
    templateId: 'general-business', organizationName: '', workspaceName: '',
  })
  const [mode, setMode] = useState<DataMode>('live')
  const [errors, setErrors] = useState<Partial<Record<'organizationName' | 'workspaceName', true>>>({})
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    const nextErrors: typeof errors = {}
    if (values.organizationName.trim().length < 2) nextErrors.organizationName = true
    if (values.workspaceName.trim().length < 2) nextErrors.workspaceName = true
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) {
      const field = event.currentTarget.elements.namedItem(Object.keys(nextErrors)[0] ?? '')
      if (field instanceof HTMLElement) field.focus()
      return
    }
    setBusy(true); setLoadFailed(false)
    try {
      const demo = setup && mode === 'demo' ? await createProfessionalDemo(values.templateId, locale, allTickets) : undefined
      const result = saveWorkspace(values, mode, locale, demo)
      setSaved(result.ok)
      if (result.ok && setup) navigate('/dashboard', { replace: true })
    } catch { setLoadFailed(true) }
    finally { setBusy(false) }
  }
  return (
    <form className="workspace-form" onSubmit={(event) => void submit(event)} noValidate onChange={() => setSaved(false)} aria-busy={busy}>
      {loadFailed && <p role="alert" className="field-error">{t('data.error.malformed')}</p>}
      <fieldset disabled={busy || locked} className="workspace-controls">
      <div className="form-grid">
        <Input name="organizationName" dir="auto" label={t('workspace.organization')} autoComplete="organization" maxLength={100} value={values.organizationName} error={errors.organizationName ? t('workspace.invalidOrganization') : undefined} onChange={(event) => setValues({ ...values, organizationName: event.target.value })} />
        <Input name="workspaceName" dir="auto" label={t('workspace.name')} placeholder={t('workspace.namePlaceholder')} maxLength={100} value={values.workspaceName} error={errors.workspaceName ? t('workspace.invalidName') : undefined} onChange={(event) => setValues({ ...values, workspaceName: event.target.value })} />
        <Select className="span-2" label={t('workspace.template')} value={values.templateId} options={workspaceTemplates.map((template) => ({ value: template.id, label: templateLabel(template.id, t) }))} onChange={(event) => {
          const template = workspaceTemplates.find((item) => item.id === event.target.value)
          if (template) setValues({ ...values, templateId: template.id })
        }} />
      </div>
      {setup && <fieldset className="setup-data-choice">
        <legend>{t('workspace.initialData')}</legend>
        <label><input type="radio" name="initial-data" checked={mode === 'live'} onChange={() => setMode('live')} />{t('workspace.empty')}</label>
        <label><input type="radio" name="initial-data" checked={mode === 'demo'} onChange={() => setMode('demo')} />{t('workspace.separateDemo')}</label>
      </fieldset>}
      <div className="form-actions">
        {saved && <span className="inline-success" role="status">{t('workspace.saved')}</span>}
        <Button type="submit" disabled={locked || busy} icon={setup ? <Building2 size={18} /> : <Check size={18} />}>{t(busy ? 'data.processing' : setup ? 'workspace.create' : 'workspace.save')}</Button>
      </div>
      </fieldset>
    </form>
  )
}


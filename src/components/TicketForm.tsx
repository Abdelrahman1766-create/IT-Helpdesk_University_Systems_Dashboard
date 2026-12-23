import { useState, type FormEvent } from 'react'
import { Send } from 'lucide-react'
import type { TicketFormValues } from '../types/ticket'
import { ticketPriorityOptions, ticketStatusOptions, workspaceCategoryOptions, workspaceDepartmentOptions } from '../utils/labels'
import { validateTicket, type TicketErrors } from '../domain/tickets'
import { requesterLabel } from '../data/workspaceMessages'
import { useLocale } from '../hooks/useLocale'
import { useTicketStore } from '../hooks/useTicketStore'
import { Button } from './Button'
import { Input } from './Input'
import { Select } from './Select'

const initialValues: TicketFormValues = {
  requesterName: '',
  department: '',
  title: '',
  category: 'software',
  priority: 'medium',
  status: 'open',
  description: '',
}

interface TicketFormProps {
  onSubmit: (values: TicketFormValues) => boolean
}

export const TicketForm = ({ onSubmit }: TicketFormProps) => {
  const { t } = useLocale()
  const { workspace, allTickets, locked, dataMode } = useTicketStore()
  const categories = workspace ? workspaceCategoryOptions(workspace, allTickets, t) : []
  const defaults = { ...initialValues, category: categories[0]?.value ?? 'other' }
  const [values, setValues] = useState<TicketFormValues>(defaults)
  const [errors, setErrors] = useState<TicketErrors>({})
  const errorText = (field: keyof TicketFormValues) => {
    const code = errors[field]
    return code ? t(`validation.${code}`) : undefined
  }
  const departmentOptions = workspace ? workspaceDepartmentOptions(workspace, allTickets, t) : []
  const departments = workspace ? [...new Set([
    ...departmentOptions.map((item) => item.label),
    ...allTickets.map((ticket) => ticket.department),
  ])] : []

  const updateValue = <K extends keyof TicketFormValues>(field: K, value: TicketFormValues[K]) => {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors = validateTicket(values, categories.map((item) => item.value))
    setErrors(nextErrors)
    const firstError = Object.keys(nextErrors)[0]
    if (firstError) {
      const field = event.currentTarget.elements.namedItem(firstError)
      if (field instanceof HTMLElement) field.focus()
      return
    }
    const departmentId = departmentOptions.find((option) => option.label === values.department)?.value
    const saved = onSubmit({ ...values, ...(departmentId ? { departmentId } : {}) })
    if (saved) setValues(defaults)
  }

  return (
    <form className="ticket-form" onSubmit={handleSubmit} noValidate>
      {dataMode === 'demo' && <p className="demo-form-label">{t('tickets.demoTicket')}</p>}
      <div className="form-grid">
        <Input
          dir="auto"
          name="requesterName"
          label={workspace ? requesterLabel(workspace.templateId, t) : t('field.requester')}
          value={values.requesterName}
          error={errorText('requesterName')}
          maxLength={120}
          onChange={(event) => updateValue('requesterName', event.target.value)}
          placeholder={t('field.nameExample')}
          autoComplete="name"
        />
        <Input
          label={t('field.department')}
          dir="auto"
          name="department"
          list="workspace-departments"
          maxLength={120}
          value={values.department}
          error={errorText('department')}
          onChange={(event) => updateValue('department', event.target.value)}
          placeholder={departments[0] ? t('field.departmentExample', { department: departments[0] }) : t('field.departmentPlaceholder')}
          autoComplete="organization"
        />
        <datalist id="workspace-departments">{departments.map((department) => <option value={department} key={department} />)}</datalist>
        <Input
          className="span-2"
          label={t('field.title')}
          dir="auto"
          name="title"
          value={values.title}
          error={errorText('title')}
          onChange={(event) => updateValue('title', event.target.value)}
          placeholder={t('field.titlePlaceholder')}
          maxLength={90}
        />
        <Select
          label={t('field.category')}
          name="category"
          value={values.category}
          error={errorText('category')}
          options={categories}
          onValueChange={(value) => updateValue('category', value)}
        />
        <Select
          label={t('field.priority')}
          name="priority"
          value={values.priority}
          options={ticketPriorityOptions(t)}
          error={errorText('priority')}
          onValueChange={(value) => updateValue('priority', value)}
        />
        <Select
          label={t('field.status')}
          name="status"
          value={values.status}
          options={ticketStatusOptions(t)}
          error={errorText('status')}
          onValueChange={(value) => updateValue('status', value)}
        />
      </div>
      <div className="field">
        <label className="field-label" htmlFor="ticket-description">{t('field.description')}</label>
        <textarea
          id="ticket-description"
          dir="auto"
          name="description"
          maxLength={10000}
          aria-invalid={Boolean(errors.description)}
          aria-describedby={errors.description ? 'description-error' : undefined}
          className={errors.description ? 'field-control textarea field-control-error' : 'field-control textarea'}
          value={values.description}
          onChange={(event) => updateValue('description', event.target.value)}
          placeholder={t('field.descriptionPlaceholder')}
        />
        {errors.description && <span id="description-error" className="field-error">{errorText('description')}</span>}
      </div>
      <div className="form-actions">
        <Button type="submit" disabled={locked} icon={<Send size={18} className="directional-icon" />}>
          {t('tickets.save')}
        </Button>
      </div>
    </form>
  )
}

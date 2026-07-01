import { useState, type FormEvent } from 'react'
import { Send } from 'lucide-react'
import type {
  TicketCategory,
  TicketFormValues,
  TicketPriority,
  TicketStatus,
} from '../types/ticket'
import { ticketCategoryOptions, ticketPriorityOptions, ticketStatusOptions } from '../utils/labels'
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
  onSubmit: (values: TicketFormValues) => void
}

export const TicketForm = ({ onSubmit }: TicketFormProps) => {
  const [values, setValues] = useState<TicketFormValues>(initialValues)
  const [errors, setErrors] = useState<Partial<Record<keyof TicketFormValues, string>>>({})

  const updateValue = (field: keyof TicketFormValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  const validate = () => {
    const nextErrors: Partial<Record<keyof TicketFormValues, string>> = {}

    if (values.requesterName.trim().length < 2) {
      nextErrors.requesterName = 'Укажите имя заявителя'
    }

    if (values.department.trim().length < 2) {
      nextErrors.department = 'Укажите отдел'
    }

    if (values.title.trim().length < 5) {
      nextErrors.title = 'Название должно быть понятным'
    }

    if (values.description.trim().length < 12) {
      nextErrors.description = 'Добавьте подробное описание проблемы'
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!validate()) return

    onSubmit({
      ...values,
      requesterName: values.requesterName.trim(),
      department: values.department.trim(),
      title: values.title.trim(),
      description: values.description.trim(),
    })
    setValues(initialValues)
  }

  return (
    <form className="ticket-form" onSubmit={handleSubmit}>
      <div className="form-grid">
        <Input
          label="Имя заявителя"
          value={values.requesterName}
          error={errors.requesterName}
          onChange={(event) => updateValue('requesterName', event.target.value)}
          placeholder="Например, Анна Смирнова"
          autoComplete="name"
        />
        <Input
          label="Отдел"
          value={values.department}
          error={errors.department}
          onChange={(event) => updateValue('department', event.target.value)}
          placeholder="Например, Учебный отдел"
          autoComplete="organization"
        />
        <Input
          className="span-2"
          label="Название заявки"
          value={values.title}
          error={errors.title}
          onChange={(event) => updateValue('title', event.target.value)}
          placeholder="Кратко опишите запрос"
          maxLength={90}
        />
        <Select
          label="Категория"
          value={values.category}
          options={ticketCategoryOptions}
          onChange={(event) => updateValue('category', event.target.value as TicketCategory)}
        />
        <Select
          label="Приоритет"
          value={values.priority}
          options={ticketPriorityOptions}
          onChange={(event) => updateValue('priority', event.target.value as TicketPriority)}
        />
        <Select
          label="Статус"
          value={values.status}
          options={ticketStatusOptions}
          onChange={(event) => updateValue('status', event.target.value as TicketStatus)}
        />
      </div>
      <label className="field">
        <span className="field-label">Описание</span>
        <textarea
          className={errors.description ? 'field-control textarea field-control-error' : 'field-control textarea'}
          value={values.description}
          onChange={(event) => updateValue('description', event.target.value)}
          placeholder="Опишите контекст, шаги воспроизведения и ожидаемый результат"
        />
        {errors.description && <span className="field-error">{errors.description}</span>}
      </label>
      <div className="form-actions">
        <Button type="submit" icon={<Send size={18} />}>
          Сохранить заявку
        </Button>
      </div>
    </form>
  )
}

import type { TicketCategory, TicketPriority, TicketStatus } from '../types/ticket'

export interface SelectOption<TValue extends string = string> {
  value: TValue
  label: string
}

export const statusLabels: Record<TicketStatus, string> = {
  open: 'Открыта',
  'in-progress': 'В работе',
  resolved: 'Решена',
}

export const priorityLabels: Record<TicketPriority, string> = {
  low: 'Низкий',
  medium: 'Средний',
  high: 'Высокий',
}

export const categoryLabels: Record<TicketCategory, string> = {
  hardware: 'Оборудование',
  software: 'Программное обеспечение',
  network: 'Сеть и интернет',
  access: 'Доступы',
  'system-development': 'Доработка системы',
  other: 'Другое',
}

export const ticketStatusOptions = [
  { value: 'open', label: statusLabels.open },
  { value: 'in-progress', label: statusLabels['in-progress'] },
  { value: 'resolved', label: statusLabels.resolved },
] satisfies ReadonlyArray<SelectOption<TicketStatus>>

export const ticketPriorityOptions = [
  { value: 'high', label: priorityLabels.high },
  { value: 'medium', label: priorityLabels.medium },
  { value: 'low', label: priorityLabels.low },
] satisfies ReadonlyArray<SelectOption<TicketPriority>>

export const ticketCategoryOptions = [
  { value: 'hardware', label: categoryLabels.hardware },
  { value: 'software', label: categoryLabels.software },
  { value: 'network', label: categoryLabels.network },
  { value: 'access', label: categoryLabels.access },
  { value: 'system-development', label: categoryLabels['system-development'] },
  { value: 'other', label: categoryLabels.other },
] satisfies ReadonlyArray<SelectOption<TicketCategory>>

export const formatDate = (value: string) =>
  new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))

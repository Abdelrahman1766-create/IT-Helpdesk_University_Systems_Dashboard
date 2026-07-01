import type { TicketPriority, TicketStatus } from '../types/ticket'
import { priorityLabels, statusLabels } from '../utils/labels'

type BadgeProps =
  | {
      type: 'status'
      value: TicketStatus
    }
  | {
      type: 'priority'
      value: TicketPriority
    }

export const Badge = ({ type, value }: BadgeProps) => {
  const label = type === 'status' ? statusLabels[value] : priorityLabels[value]

  return <span className={`badge badge-${type}-${value}`}>{label}</span>
}

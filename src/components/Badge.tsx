import type { TicketPriority, TicketStatus } from '../types/ticket'
import { useLocale } from '../hooks/useLocale'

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
  const { t } = useLocale()
  const label = type === 'status' ? t(`status.${value}`) : t(`priority.${value}`)

  return <span className={`badge badge-${type}-${value}`}>{label}</span>
}

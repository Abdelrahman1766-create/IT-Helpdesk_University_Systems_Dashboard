import type { ReactNode } from 'react'
import { Card } from './Card'
import { useLocale } from '../hooks/useLocale'

interface StatCardProps {
  title: string
  value: number | string
  caption: string
  icon: ReactNode
  tone?: 'blue' | 'green' | 'amber' | 'red' | 'violet'
}

export const StatCard = ({ title, value, caption, icon, tone = 'blue' }: StatCardProps) => {
  const { number } = useLocale()
  return (
  <Card animated className={`stat-card stat-${tone}`}>
    <div className="stat-icon">{icon}</div>
    <div>
      <p className="stat-title">{title}</p>
      <strong className="stat-value">{typeof value === 'number' ? number(value) : value}</strong>
      <p className="stat-caption">{caption}</p>
    </div>
  </Card>
)
}

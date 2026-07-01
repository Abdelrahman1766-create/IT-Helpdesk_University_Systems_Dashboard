import type { ReactNode } from 'react'
import { Card } from './Card'

interface StatCardProps {
  title: string
  value: number | string
  caption: string
  icon: ReactNode
  tone?: 'blue' | 'green' | 'amber' | 'red' | 'violet'
}

export const StatCard = ({ title, value, caption, icon, tone = 'blue' }: StatCardProps) => (
  <Card animated className={`stat-card stat-${tone}`}>
    <div className="stat-icon">{icon}</div>
    <div>
      <p className="stat-title">{title}</p>
      <strong className="stat-value">{value}</strong>
      <p className="stat-caption">{caption}</p>
    </div>
  </Card>
)

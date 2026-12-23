import { useTicketStore } from '../hooks/useTicketStore'
import { useLocale } from '../hooks/useLocale'
import { categoryLabel } from '../utils/labels'

export const CategoryTag = ({ id }: { id: string }) => {
  const { workspace } = useTicketStore()
  const { t } = useLocale()
  const color = workspace?.customCategories.find((item) => item.id === id)?.color ?? 'neutral'
  return <span className="category-tag"><i className={`category-dot color-${color}`} aria-hidden="true" /><bdi>{categoryLabel(id, workspace, t)}</bdi></span>
}

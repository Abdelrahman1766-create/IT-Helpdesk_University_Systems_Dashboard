import type { Ticket } from '../types/ticket'
import type { CustomOption, WorkspaceConfig } from '../types/workspace'
import { legacyCategoryIds, workspaceTemplates } from './workspace'
import { newId } from './tickets'
import { DATA_LIMITS, DataError } from './dataLimits'

export type CatalogKind = 'categories' | 'departments'
export const categoryColors = ['blue', 'green', 'amber', 'red', 'violet', 'neutral'] as const
export type CategoryColor = typeof categoryColors[number]
export const builtInIds = (kind: CatalogKind) => [...new Set(kind === 'categories'
  ? [...legacyCategoryIds, ...workspaceTemplates.flatMap((template) => [...template.categoryIds])]
  : workspaceTemplates.flatMap((template) => [...template.departmentIds]))]
export const catalogOptions = (workspace: WorkspaceConfig, kind: CatalogKind, includeArchived = false) =>
  workspace[kind === 'categories' ? 'customCategories' : 'customDepartments'].filter((item) => includeArchived || !item.archived)

export const definitionUsage = (definition: CustomOption, kind: CatalogKind, tickets: readonly Ticket[]) =>
  tickets.filter((ticket) => kind === 'categories' ? ticket.category === definition.id :
    ticket.departmentId === definition.id || (!ticket.departmentId && ticket.department === definition.label)).length

export const saveDefinition = (workspace: WorkspaceConfig, kind: CatalogKind, label: string, color: CategoryColor = 'blue', id?: string): WorkspaceConfig => {
  const key = kind === 'categories' ? 'customCategories' : 'customDepartments'
  if (!label.trim() || label.length > DATA_LIMITS.label) throw new DataError('catalog_name')
  const comparable = label.trim().normalize('NFC').toLowerCase()
  if (workspace[key].some((item) => item.id !== id && item.label.trim().normalize('NFC').toLowerCase() === comparable)) throw new DataError('catalog_duplicate')
  if (!categoryColors.includes(color)) throw new DataError('catalog_name')
  if (id && !workspace[key].some((item) => item.id === id)) throw new DataError('catalog_builtin')
  if (!id && workspace[key].length >= DATA_LIMITS.catalogEntries) throw new DataError('limit')
  const option: CustomOption = { id: id ?? `custom-${newId()}`, label, color }
  return { ...workspace, [key]: id ? workspace[key].map((item) => item.id === id ? { ...item, label, color } : item) : [...workspace[key], option] }
}

export const archiveDefinition = (workspace: WorkspaceConfig, kind: CatalogKind, id: string, archived: boolean, tickets: readonly Ticket[]): WorkspaceConfig => {
  const key = kind === 'categories' ? 'customCategories' : 'customDepartments'
  const option = workspace[key].find((item) => item.id === id)
  if (!option) throw new DataError('catalog_builtin')
  if (archived && definitionUsage(option, kind, tickets)) throw new DataError('catalog_used')
  return { ...workspace, [key]: workspace[key].map((item) => item.id === id ? { ...item, archived } : item) }
}

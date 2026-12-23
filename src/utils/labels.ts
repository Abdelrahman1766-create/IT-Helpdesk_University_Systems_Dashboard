import type { Ticket, TicketCategory } from '../types/ticket'
import type { WorkspaceConfig } from '../types/workspace'
import { priorities, statuses } from '../domain/tickets'
import { categoryIdsFor } from '../domain/workspace'
import { translatedLabel } from '../data/workspaceMessages'
import type { Translate } from '../i18n/catalogs'
import { getTemplate } from '../domain/workspace'

export interface SelectOption<TValue extends string = string> {
  value: TValue
  label: string
}

export const categoryLabel = (id: TicketCategory, workspace: WorkspaceConfig | null | undefined, t: Translate) =>
  workspace?.customCategories.find((category) => category.id === id)?.label ?? translatedLabel('category', id, t)

export const workspaceCategoryOptions = (workspace: WorkspaceConfig, tickets: readonly Ticket[], t: Translate) =>
  categoryIdsFor(workspace, tickets).filter((id) => !workspace.customCategories.some((item) => item.id === id && item.archived)).map((id) => ({ value: id, label: categoryLabel(id, workspace, t) }))

export const workspaceDepartmentOptions = (workspace: WorkspaceConfig, tickets: readonly Ticket[], t: Translate) =>
  [...new Set([...getTemplate(workspace.templateId).departmentIds, ...workspace.customDepartments.filter((item) => !item.archived).map((item) => item.id), ...tickets.flatMap((ticket) => ticket.departmentId ? [ticket.departmentId] : [])])]
    .filter((id) => !workspace.customDepartments.some((item) => item.id === id && item.archived))
    .map((id) => ({ value: id, label: workspace.customDepartments.find((item) => item.id === id)?.label ?? translatedLabel('department', id, t) }))

export const ticketStatusOptions = (t: Translate) => statuses.map((value) => ({ value, label: t(`status.${value}`) }))
export const ticketPriorityOptions = (t: Translate) => [...priorities].reverse().map((value) => ({ value, label: t(`priority.${value}`) }))

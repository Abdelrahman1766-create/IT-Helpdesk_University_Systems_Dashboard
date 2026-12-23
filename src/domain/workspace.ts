import type { Ticket } from '../types/ticket'
import type { WorkspaceConfig, WorkspacePreferences, WorkspaceTemplateId } from '../types/workspace'

export interface WorkspaceTemplate {
  id: WorkspaceTemplateId
  categoryIds: readonly string[]
  departmentIds: readonly string[]
  requesterKey: 'requester' | 'customer' | 'employee'
}

export const workspaceTemplates: readonly WorkspaceTemplate[] = [
  { id: 'general-business', categoryIds: ['administration', 'finance', 'operations', 'human-resources', 'it-support'], departmentIds: ['administration', 'finance', 'operations', 'human-resources', 'it'], requesterKey: 'employee' },
  { id: 'university', categoryIds: ['student-accounts', 'lms', 'university-email', 'campus-wifi', 'academic-systems'], departmentIds: ['academic-office', 'admissions', 'faculty', 'library', 'it'], requesterKey: 'requester' },
  { id: 'it-services', categoryIds: ['hardware', 'software', 'network', 'access', 'infrastructure'], departmentIds: ['engineering', 'it', 'security', 'operations'], requesterKey: 'requester' },
  { id: 'e-commerce', categoryIds: ['orders', 'payments', 'shipping', 'returns', 'product-issues'], departmentIds: ['sales', 'warehouse', 'logistics', 'finance', 'support'], requesterKey: 'customer' },
  { id: 'telecommunications', categoryIds: ['connectivity', 'network-outages', 'billing', 'service-activation', 'technical-support'], departmentIds: ['network-operations', 'field-service', 'billing', 'support'], requesterKey: 'customer' },
  { id: 'customer-support', categoryIds: ['general-inquiries', 'complaints', 'account-issues', 'billing', 'service-requests'], departmentIds: ['support', 'customer-success', 'billing', 'technical-support'], requesterKey: 'customer' },
]

export const legacyCategoryIds = ['hardware', 'software', 'network', 'access', 'system-development', 'other'] as const

export const getTemplate = (id: WorkspaceTemplateId) => {
  const template = workspaceTemplates.find((item) => item.id === id)
  if (!template) throw new Error('invalid_template')
  return template
}

export const isTemplateId = (value: unknown): value is WorkspaceTemplateId =>
  workspaceTemplates.some((template) => template.id === value)

export const categoryIdsFor = (workspace: WorkspaceConfig, tickets: readonly Ticket[] = []) =>
  [...new Set([
    ...getTemplate(workspace.templateId).categoryIds,
    ...workspace.customCategories.map((category) => category.id),
    ...tickets.map((ticket) => ticket.category),
  ])]

export const configureWorkspace = (
  values: WorkspacePreferences,
  previous: WorkspaceConfig | null = null,
): WorkspaceConfig => {
  if (!isTemplateId(values.templateId)) throw new Error('invalid_template')
  const organizationName = values.organizationName.trim()
  const workspaceName = values.workspaceName.trim()
  if (organizationName.length < 2 || organizationName.length > 100) throw new Error('invalid_organization')
  if (workspaceName.length < 2 || workspaceName.length > 100) throw new Error('invalid_workspace')
  return {
    ...previous,
    ...values,
    organizationName,
    workspaceName,
    customCategories: previous?.customCategories ?? [],
    customDepartments: previous?.customDepartments ?? [],
  }
}

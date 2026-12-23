import type { Ticket } from './ticket'

export type WorkspaceTemplateId =
  | 'general-business'
  | 'university'
  | 'it-services'
  | 'e-commerce'
  | 'telecommunications'
  | 'customer-support'

export type DataMode = 'live' | 'demo'

export interface CustomOption {
  id: string
  label: string
  color?: 'blue' | 'green' | 'amber' | 'red' | 'violet' | 'neutral'
  archived?: boolean
}

export interface WorkspaceConfig {
  organizationName: string
  workspaceName: string
  templateId: WorkspaceTemplateId
  customCategories: CustomOption[]
  customDepartments: CustomOption[]
}

export interface WorkspacePreferences {
  organizationName: string
  workspaceName: string
  templateId: WorkspaceTemplateId
}

export interface HelpdeskData {
  schemaVersion: 1
  revision: string
  workspace: WorkspaceConfig | null
  dataMode: DataMode
  tickets: Ticket[]
  demoTickets: Ticket[]
}

import type { WorkspaceTemplateId } from '../../types/workspace'
export type DemoCase = readonly [title: string, description: string]
export type DemoPack = Record<WorkspaceTemplateId, readonly DemoCase[]>

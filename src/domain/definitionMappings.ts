import type { ImportDocument } from '../types/dataExchange'
import type { CustomOption, HelpdeskData } from '../types/workspace'
import { emptyMappings, unknownDefinitions, type DefinitionMappings } from './importValidation'
import { saveDefinition } from './catalogManagement'
import { DataError, isNeutralId } from './dataLimits'

export interface DefinitionChoice { target: string; label: string }
export type DefinitionChoices = Record<string, DefinitionChoice>
export const resolveDefinitions = (document: ImportDocument, data: HelpdeskData, choices: DefinitionChoices): DefinitionMappings => {
  const mappings = emptyMappings()
  let workspace = data.workspace
  if (!workspace) throw new DataError('required')
  for (const kind of ['categories', 'departments'] as const) for (const id of unknownDefinitions(document, data, kind)) {
    const choice = choices[`${kind}:${id}`]
    if (!choice?.target) continue
    if (choice.target !== '__create') { mappings[kind][id] = choice.target; continue }
    if (!isNeutralId(id)) throw new DataError(kind === 'categories' ? 'unknown_category' : 'unknown_department')
    const key = kind === 'categories' ? 'customCategories' : 'customDepartments'
    const updated = saveDefinition(workspace, kind, choice.label)
    const generated = updated[key].at(-1)
    if (!generated) throw new DataError('malformed')
    const option: CustomOption = { ...generated, id }
    workspace = { ...workspace, [key]: [...workspace[key], option] }
    mappings[kind][id] = id
    mappings[kind === 'categories' ? 'newCategories' : 'newDepartments'].push(option)
  }
  return mappings
}

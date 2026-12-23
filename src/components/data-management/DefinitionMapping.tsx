import type { Dispatch, SetStateAction } from 'react'
import type { ImportDocument } from '../../types/dataExchange'
import type { HelpdeskData } from '../../types/workspace'
import { unknownDefinitions } from '../../domain/importValidation'
import { builtInIds, type CatalogKind } from '../../domain/catalogManagement'
import type { DefinitionChoices } from '../../domain/definitionMappings'
import { useLocale } from '../../hooks/useLocale'
import { categoryLabel } from '../../utils/labels'
import { translatedLabel } from '../../data/workspaceMessages'
import { Input } from '../Input'
import { Select } from '../Select'

export const DefinitionMapping = ({ document, data, choices, setChoices }: { document: ImportDocument; data: HelpdeskData; choices: DefinitionChoices; setChoices: Dispatch<SetStateAction<DefinitionChoices>> }) => {
  const { t } = useLocale()
  if (!data.workspace) return null
  const workspace = data.workspace
  const renderKind = (kind: CatalogKind) => unknownDefinitions(document, data, kind).map((id) => {
    const key = `${kind}:${id}`
    const value = choices[key] ?? { target: '', label: document[kind].find((item) => item.id === id)?.label ?? id }
    const custom = kind === 'categories' ? workspace.customCategories : workspace.customDepartments
    const ids = [...builtInIds(kind), ...custom.filter((item) => !item.archived).map((item) => item.id)]
    return <div className="definition-mapping" key={key}>
      <strong><bdi>{id}</bdi></strong>
      <Select label={t(kind === 'categories' ? 'field.category' : 'field.department')} value={value.target} onValueChange={(target) => setChoices((current) => ({ ...current, [key]: { ...value, target } }))} options={[
        { value: '', label: t('data.reject') }, { value: '__create', label: t('data.createDefinition') },
        ...ids.map((identifier) => ({ value: identifier, label: kind === 'categories' ? categoryLabel(identifier, workspace, t) : custom.find((item) => item.id === identifier)?.label ?? translatedLabel('department', identifier, t) })),
      ]} />
      {value.target === '__create' && <Input label={t('catalog.name')} dir="auto" maxLength={120} value={value.label} onChange={(event) => setChoices((current) => ({ ...current, [key]: { ...value, label: event.target.value } }))} />}
    </div>
  })
  const categories = renderKind('categories')
  const departments = renderKind('departments')
  return categories.length || departments.length ? <section className="data-section"><h3>{t('data.unknownDefinitions')}</h3>{categories}{departments}</section> : null
}

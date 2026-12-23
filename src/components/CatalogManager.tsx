import { useId, useState, type FormEvent } from 'react'
import { Archive, ArchiveRestore, Check, Pencil, Plus, X } from 'lucide-react'
import { useLocale } from '../hooks/useLocale'
import { useTicketStore } from '../hooks/useTicketStore'
import { builtInIds, categoryColors, definitionUsage, type CatalogKind, type CategoryColor } from '../domain/catalogManagement'
import { translatedLabel } from '../data/workspaceMessages'
import { getTemplate } from '../domain/workspace'
import { Input } from './Input'
import { Select } from './Select'
import { Button } from './Button'
import { ConfirmDialog } from './ConfirmDialog'

export const CatalogManager = () => {
  const { t, number } = useLocale()
  const store = useTicketStore()
  const [kind, setKind] = useState<CatalogKind>('categories')
  const [query, setQuery] = useState('')
  const [label, setLabel] = useState('')
  const [color, setColor] = useState<CategoryColor>('blue')
  const [editing, setEditing] = useState<string | undefined>(undefined)
  const [saved, setSaved] = useState(false)
  const [archiveId, setArchiveId] = useState<string | null>(null)
  const id = useId()
  if (!store.workspace) return null
  const custom = store.workspace[kind === 'categories' ? 'customCategories' : 'customDepartments']
  const template = getTemplate(store.workspace.templateId)
  const relevant = new Set(kind === 'categories' ? [...template.categoryIds, ...store.allTickets.map((ticket) => ticket.category)] : [...template.departmentIds, ...store.allTickets.flatMap((ticket) => ticket.departmentId ? [ticket.departmentId] : [])])
  const definitions = [
    ...builtInIds(kind).filter((identifier) => relevant.has(identifier) && !custom.some((item) => item.id === identifier)).map((identifier) => ({ id: identifier, label: translatedLabel(kind === 'categories' ? 'category' : 'department', identifier, t), builtin: true, color: 'neutral' as CategoryColor, archived: false })),
    ...custom.map((item) => ({ ...item, builtin: false })),
  ].filter((item) => `${item.id} ${item.label}`.toLocaleLowerCase().normalize('NFC').includes(query.toLocaleLowerCase().normalize('NFC')))
  const clear = () => { setLabel(''); setEditing(undefined); setColor('blue') }
  const save = (event: FormEvent) => {
    event.preventDefault(); setSaved(false)
    const result = store.saveCatalogDefinition(kind, label, color, editing)
    if (result.ok) { setSaved(true); clear() }
  }
  return <section className="data-section catalog-manager">
    <h2>{t('catalog.title')}</h2>
    <div className="catalog-controls"><Select label={t('catalog.title')} value={kind} onValueChange={(value) => { setKind(value); setQuery(''); clear(); setSaved(false) }} options={[{ value: 'categories', label: t('catalog.categories') }, { value: 'departments', label: t('catalog.departments') }]} /><Input label={t('tickets.search')} value={query} onChange={(event) => setQuery(event.target.value)} /></div>
    <form className="catalog-form" onSubmit={save} noValidate onChange={() => setSaved(false)}>
      <h3>{t(editing ? 'catalog.edit' : 'catalog.create')}</h3>
      <Input id={`${id}-name`} label={t('catalog.name')} dir="auto" value={label} maxLength={120} onChange={(event) => setLabel(event.target.value)} />
      {kind === 'categories' && <fieldset className="color-picker"><legend>{t('catalog.color')}</legend>{categoryColors.map((option) => <label key={option} title={t(`catalog.${option}`)}><input type="radio" name={`${id}-color`} value={option} checked={color === option} onChange={() => setColor(option)} /><span className={`color-choice color-${option}`} aria-hidden="true" /><span className="sr-only">{t(`catalog.${option}`)}</span></label>)}</fieldset>}
      <div className="data-actions">{editing && <Button variant="secondary" icon={<X size={17} />} onClick={() => { clear(); setSaved(false) }}>{t('common.cancel')}</Button>}<Button type="submit" disabled={store.locked} icon={editing ? <Check size={17} /> : <Plus size={17} />}>{t(editing ? 'catalog.save' : 'catalog.create')}</Button></div>
    </form>
    {saved && <p className="inline-success" role="status">{t('catalog.saved')}</p>}
    <div className="catalog-list">{definitions.length === 0 ? <p>{t('catalog.empty')}</p> : definitions.map((definition) => {
      const usage = definition.builtin && kind === 'departments' ? store.allTickets.filter((ticket) => ticket.departmentId === definition.id).length : definitionUsage(definition, kind, store.allTickets)
      return <div className="catalog-row" key={definition.id}>
        <span className={`category-dot color-${definition.color ?? 'neutral'}`} aria-hidden="true" />
        <div className="catalog-description"><strong><bdi>{definition.label}</bdi></strong><small dir="ltr">{definition.id}</small><span>{t('catalog.usage', { count: number(usage) })}{definition.builtin ? <> · {t('catalog.builtin')}</> : definition.archived ? <> · {t('catalog.archived')}</> : null}</span></div>
        {!definition.builtin && <div className="row-actions"><Button variant="ghost" icon={<Pencil size={17} />} title={t('catalog.edit')} disabled={store.locked} onClick={() => { setEditing(definition.id); setLabel(definition.label); setColor(definition.color ?? 'blue'); setSaved(false); document.getElementById(`${id}-name`)?.focus() }} /><Button variant="ghost" icon={definition.archived ? <ArchiveRestore size={17} /> : <Archive size={17} />} title={t(definition.archived ? 'archive.restore' : usage ? 'data.error.catalog_used' : 'archive.archive')} disabled={store.locked || (!definition.archived && usage > 0)} onClick={() => {
          setSaved(false)
          if (definition.archived) setSaved(store.archiveCatalogDefinition(kind, definition.id, false).ok)
          else setArchiveId(definition.id)
        }} /></div>}
      </div>
    })}</div>
    <ConfirmDialog open={archiveId !== null} title={t('archive.archive')} body={t('catalog.archiveWarning')} confirmLabel={t('archive.archive')} onCancel={() => setArchiveId(null)} onConfirm={() => { if (archiveId) setSaved(store.archiveCatalogDefinition(kind, archiveId, true).ok); setArchiveId(null) }} />
  </section>
}

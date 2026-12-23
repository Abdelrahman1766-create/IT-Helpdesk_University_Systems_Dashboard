import type { WorkspaceTemplateId } from '../types/workspace'
import { getTemplate } from '../domain/workspace'
import { isMessageKey, type Translate } from '../i18n/catalogs'

export const translatedLabel = (group: 'category' | 'department', id: string, t: Translate) => {
  const key = `${group}.${id}`
  return isMessageKey(key) ? t(key) : id
}

export const templateLabel = (id: WorkspaceTemplateId, t: Translate) => t(`template.${id}`)
export const requesterLabel = (id: WorkspaceTemplateId, t: Translate) => t(`field.${getTemplate(id).requesterKey}`)

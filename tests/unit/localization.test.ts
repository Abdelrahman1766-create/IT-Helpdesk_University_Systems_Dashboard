import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { createInstance } from 'i18next'
import { messages, type MessageKey } from '../../src/i18n/catalogs'
import { detectLocale, LANGUAGE_KEY, normalizeLocale, persistLocale, resolveLocale } from '../../src/i18n/preferences'
import { DISPLAY_TIME_ZONE, formatLocalizedDate, formatLocalizedNumber } from '../../src/i18n/formatting'
import { directionForLocale, supportedLocales } from '../../src/types/locale'
import { legacyCategoryIds, workspaceTemplates } from '../../src/domain/workspace'
import { createDemoTickets } from '../../src/data/workspaceSamples'
import { HelpdeskStore } from '../../src/services/helpdeskStore'
import { STORAGE_KEY, type StorageAdapter } from '../../src/services/persistence'

describe('locale selection', () => {
  it('gives saved preference priority over the browser', () => {
    expect(resolveLocale('ru', ['fr-FR', 'en'])).toBe('ru')
    expect(resolveLocale('ar-EG', ['en'])).toBe('ar')
  })
  it('detects the first supported browser language before the English fallback', () => {
    expect(resolveLocale(null, ['de-DE', 'fr-CA', 'ar'])).toBe('fr')
    expect(resolveLocale('not-supported', ['ar-SA'])).toBe('ar')
    expect(resolveLocale(null, ['de-DE', 'ja'])).toBe('en')
    expect(resolveLocale(null, [])).toBe('en')
  })
  it('normalizes regional variants and rejects unknown values', () => {
    expect(normalizeLocale(' EN_gb ')).toBe('en')
    expect(normalizeLocale('FR-ca')).toBe('fr')
    expect(normalizeLocale(42)).toBeUndefined()
    expect(normalizeLocale('')).toBeUndefined()
  })
  it('handles unavailable browser storage without throwing', () => {
    expect(() => detectLocale()).not.toThrow()
    expect(persistLocale('fr')).toBe(false)
    expect(LANGUAGE_KEY).not.toBe(STORAGE_KEY)
  })
  it('uses RTL only for Arabic', () => {
    for (const locale of supportedLocales) expect(directionForLocale(locale)).toBe(locale === 'ar' ? 'rtl' : 'ltr')
  })
})

describe('catalog integrity', () => {
  it.each(supportedLocales)('uses the ResolveFlow AI brand in %s without changing localized navigation', (locale) => {
    expect(messages[locale]['app.title']).toBe('ResolveFlow AI')
    expect(messages[locale]['app.brand']).toBe('ResolveFlow AI')
    expect(messages[locale]['nav.dashboard']).toBeTruthy()
  })
  const keys = Object.keys(messages.en) as MessageKey[]
  const placeholders = (value: string) => [...value.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]).sort()
  it.each(supportedLocales)('has a complete, nonempty %s catalog with matching placeholders', (locale) => {
    expect(Object.keys(messages[locale]).sort()).toEqual([...keys].sort())
    for (const key of keys) {
      expect(messages[locale][key].trim().length, `${locale}:${key}`).toBeGreaterThan(0)
      expect(placeholders(messages[locale][key]), `${locale}:${key}`).toEqual(placeholders(messages.en[key]))
    }
  })
  it.each(supportedLocales)('covers all template, category and department identifiers in %s', (locale) => {
    const catalog: Record<string, string> = messages[locale]
    for (const template of workspaceTemplates) {
      expect(catalog[`template.${template.id}`]).toBeTruthy()
      for (const category of template.categoryIds) expect(catalog[`category.${category}`]).toBeTruthy()
      for (const department of template.departmentIds) expect(catalog[`department.${department}`]).toBeTruthy()
      const demo = createDemoTickets(template.id, [], locale)
      expect(demo[0]?.title).toBe(catalog[`demo.${template.id}.firstTitle`])
      expect(demo[0]?.category).toBe(template.categoryIds[0])
    }
    for (const category of legacyCategoryIds) expect(catalog[`category.${category}`]).toBeTruthy()
  })
  it('interpolates localized labels without changing inserted user text', async () => {
    const instance = createInstance()
    await instance.init({ lng: 'fr', keySeparator: false, resources: { fr: { translation: messages.fr } }, interpolation: { escapeValue: false } })
    const name = '  قسم IT / Équipe №12  '
    expect(instance.t('field.departmentExample', { department: name })).toBe(`Par exemple, ${name}`)
  })
  it('keeps interface copy in catalogs rather than JSX text and visible attributes', () => {
    const violations: string[] = []
    const sourceFiles = (folder: string): string[] => readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
      const file = path.join(folder, entry.name)
      return entry.isDirectory() ? sourceFiles(file) : entry.name.endsWith('.tsx') ? [file] : []
    })
    for (const folder of ['src/components', 'src/pages']) {
      for (const file of sourceFiles(folder)) {
        const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
        const visit = (node: ts.Node) => {
          if (ts.isJsxText(node) && node.text.trim() && !/^[\s·:]+$/.test(node.text)) violations.push(`${file}: ${node.text.trim()}`)
          if (ts.isJsxAttribute(node) && ['label', 'placeholder', 'title', 'aria-label', 'alt'].includes(node.name.getText(source)) && node.initializer && ts.isStringLiteral(node.initializer) && node.initializer.text) violations.push(`${file}: ${node.initializer.text}`)
          ts.forEachChild(node, visit)
        }
        visit(source)
      }
    }
    expect(violations).toEqual([])
  })
})

describe('localized formatting and content integrity', () => {
  it('uses an explicit UTC, Gregorian, 24-hour policy', () => {
    expect(DISPLAY_TIME_ZONE).toBe('UTC')
    const displayed = formatLocalizedDate('2026-01-02T03:04:00.000Z', 'en')
    expect(displayed).toContain('03:04')
    expect(displayed).toContain('UTC')
    expect(displayed).toContain('2026')
    expect(formatLocalizedDate('2026-01-02T03:04:00.000Z', 'fr')).toContain('janv.')
  })
  it('formats Arabic numbers and dates with Western digits', () => {
    expect(formatLocalizedNumber(1234, 'en')).toBe('1,234')
    expect(formatLocalizedNumber(1234, 'ar')).toMatch(/^1.234$/)
    expect(formatLocalizedDate('2026-12-22T09:05:00Z', 'ar')).not.toMatch(/[٠-٩۰-۹]/)
    expect(formatLocalizedNumber(1234, 'fr')).toContain('234')
    expect(formatLocalizedDate('2026-01-02T03:04:00.000Z', 'ar')).not.toMatch(/[٠-٩۰-۹]/)
  })
  it('preserves exact mixed-script ticket and note content across storage reloads', () => {
    const entries = new Map<string, string>()
    const storage: StorageAdapter = { getItem: (key) => entries.get(key) ?? null, setItem: (key, value) => { entries.set(key, value) } }
    const store = new HelpdeskStore(storage)
    store.saveWorkspace({ organizationName: 'Example', workspaceName: 'Support', templateId: 'it-services' })
    const values = { requesterName: '  أحمد / Élodie  ', department: '  ИТ / IT  ', title: '  Ошибка VPN / مشكلة في VPN  ', category: 'network', priority: 'high' as const, status: 'open' as const, description: '  السطر الأول / First line\nDeuxième ligne / Вторая строка  ' }
    const created = store.addTicket(values)
    if (!created.ok) throw new Error('test_creation_failed')
    const note = '  Проверено / تم الفحص\nVPN-123 / café  '
    store.addNote(created.value.id, note, 'operator')
    const reloaded = new HelpdeskStore(storage).getSnapshot().data.tickets[0]
    expect(reloaded).toMatchObject(values)
    expect(reloaded?.notes[0]?.text).toBe(note)
    expect(reloaded?.category).toBe('network')
  })
})

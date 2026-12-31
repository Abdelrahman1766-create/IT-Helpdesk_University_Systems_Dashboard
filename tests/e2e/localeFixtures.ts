import { expect, type Page, type TestInfo } from '@playwright/test'
import { messages, type MessageKey } from '../../src/i18n/catalogs'
import { normalizeLocale } from '../../src/i18n/preferences'
import { migrateLegacy, STORAGE_KEY } from '../../src/services/persistence'
import { mockTickets } from '../../src/data/mockTickets'
import type { SupportedLocale } from '../../src/types/locale'

export const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5186'
export const stateKey = STORAGE_KEY
export const projectLocale = (info: TestInfo) => normalizeLocale(info.project.metadata.language) ?? 'en'
export const text = (locale: SupportedLocale, key: MessageKey) => messages[locale][key]
export const otherLocale = (locale: SupportedLocale): SupportedLocale => ({ en: 'ar', ar: 'fr', ru: 'en', fr: 'ru' })[locale] as SupportedLocale

export const phase1Fixture = () => {
  const data = migrateLegacy([{
    ...mockTickets[0],
    title: '  مشكلة VPN / Ошибка подключения / Demande de connexion  ',
    requesterName: '  أحمد / Élodie / Анна  ',
    department: 'Support / الدعم / Поддержка / Assistance',
    description: '  تعذّر الاتصال بخدمة VPN-42.\nErreur de connexion / Ошибка подключения.  ',
  }])
  if (!data.workspace) throw new Error('invalid_fixture')
  data.workspace.organizationName = 'Отдел сопровождения информационных систем и поддержки пользователей'
  data.workspace.workspaceName = 'Assistance clientèle et gestion des demandes de services informatiques'
  return data
}

export const seedPhase1 = async (page: Page) => {
  const data = phase1Fixture()
  const raw = JSON.stringify(data)
  await page.addInitScript(({ key, value }) => {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, value)
  }, { key: stateKey, value: raw })
  return { data, raw }
}

export const setupWorkspace = async (page: Page, locale: SupportedLocale) => {
  await page.goto('/dashboard')
  await page.getByRole('button', { name: text(locale, 'workspace.create'), exact: true }).click()
  await page.getByLabel(text(locale, 'workspace.organization'), { exact: true }).fill('Example Organization')
  await page.getByLabel(text(locale, 'workspace.name'), { exact: true }).fill('Customer Desk')
  await page.getByLabel(text(locale, 'workspace.template'), { exact: true }).selectOption('e-commerce')
  await page.getByRole('button', { name: text(locale, 'workspace.create'), exact: true }).click()
  await expect.poll(() => page.evaluate((key) => {
    const raw = localStorage.getItem(key)
    return raw ? Boolean((JSON.parse(raw) as { workspace?: unknown }).workspace) : false
  }, stateKey)).toBe(true)
}

export const enterDemo = async (page: Page, locale: SupportedLocale) => {
  await page.goto('/')
  await page.getByRole('button', { name: text(locale, 'workspace.tryDemo'), exact: true }).click()
  await expect(page).toHaveURL('/dashboard')
  await expect.poll(() => page.evaluate((key) => {
    const raw = localStorage.getItem(key)
    if (!raw) return false
    const data = JSON.parse(raw) as { workspace?: unknown; dataMode?: string; demoTickets?: unknown[] }
    return Boolean(data.workspace && data.dataMode === 'demo' && data.demoTickets?.length)
  }, stateKey)).toBe(true)
}

export const assertNoOverflow = async (page: Page) => {
  const { expect } = await import('@playwright/test')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
}

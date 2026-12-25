import { expect, test, type Page } from '@playwright/test'
import { mockTickets } from '../../src/data/mockTickets'

const stateKey = 'it-helpdesk:state'
const legacyKey = 'it-helpdesk:tickets'

test.beforeEach(async ({ page }, testInfo) => {
  await page.addInitScript((dark) => {
    localStorage.setItem('it-helpdesk:theme', dark ? 'dark' : 'light')
    localStorage.setItem('it-helpdesk:language', 'ru')
  }, testInfo.project.name.endsWith('dark'))
})

const setup = async (page: Page) => {
  await page.goto('/dashboard')
  await page.getByRole('button', { name: 'Создать рабочую область' }).click()
  await page.getByLabel('Название организации').fill('Acme Support')
  await page.getByLabel('Название рабочей области').fill('Customer Desk')
  await page.getByLabel('Отраслевой шаблон').selectOption('e-commerce')
  await page.getByRole('button', { name: 'Создать рабочую область' }).click()
  await expect(page.getByRole('heading', { name: 'Панель управления', exact: true })).toBeVisible()
}

const createTicket = async (page: Page) => {
  await page.getByRole('link', { name: 'Новая заявка', exact: true }).click()
  await page.getByLabel('Имя клиента').fill('Anna Customer')
  await page.getByLabel('Отдел', { exact: true }).fill('Sales')
  await page.getByLabel('Название заявки').fill('Order delivery is delayed')
  await page.getByLabel('Описание', { exact: true }).fill('The paid order has not arrived within the confirmed delivery period.')
  await page.getByRole('button', { name: 'Сохранить заявку' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'успешно создана' })).toBeVisible()
}

test('empty setup, accurate zero metrics, themes and responsive layout', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await setup(page)
  await expect(page.getByText('Заявок пока нет', { exact: true })).toBeVisible()
  await expect(page.getByRole('progressbar')).toHaveCount(3)
  for (const bar of await page.getByRole('progressbar').all()) {
    await expect(bar).toHaveAttribute('aria-valuenow', '0')
    await expect(bar.locator('span')).toHaveCSS('width', '0px')
  }
  await expect(page.locator('html')).toHaveAttribute('data-theme', testInfo.project.name.endsWith('dark') ? 'dark' : 'light')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  const contrast = await page.locator('.navbar-actions .button-primary').evaluate((element) => {
    const style = getComputedStyle(element)
    const luminance = (color: string) => {
      const channels = (color.match(/[\d.]+/g) ?? []).slice(0, 3).map((value) => {
        const channel = Number(value) / 255
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
      })
      return (channels[0] ?? 0) * 0.2126 + (channels[1] ?? 0) * 0.7152 + (channels[2] ?? 0) * 0.0722
    }
    const foreground = luminance(style.color)
    const background = luminance(style.backgroundColor)
    return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05)
  })
  expect(contrast).toBeGreaterThanOrEqual(4.5)
  await page.screenshot({ path: testInfo.outputPath('empty-dashboard.png'), fullPage: true })
  await page.goto('/')
  await expect(page.getByText('SLA', { exact: true })).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('landing.png'), fullPage: true })
  expect(errors).toEqual([])
})

test('sidebar tour preserves an existing working ticket and supports skipping', async ({ page }) => {
  await setup(page)
  await createTicket(page)
  const saved = await page.evaluate((key) => localStorage.getItem(key), stateKey)
  if (await page.locator('#mobile-menu-trigger').isVisible()) await page.locator('#mobile-menu-trigger').click()
  await page.locator('a[href="/tour"]').click()
  await expect(page.locator('#tour-title')).toBeVisible()
  await page.locator('.tour-skip').click()
  await expect(page).toHaveURL('/')
  expect(await page.evaluate((key) => localStorage.getItem(key), stateKey)).toBe(saved)
})

test('create, retain category across template changes, notes, status and reload', async ({ page }, testInfo) => {
  await setup(page)
  await createTicket(page)
  await page.goto('/settings')
  await page.getByLabel('Отраслевой шаблон').selectOption('telecommunications')
  await page.getByRole('button', { name: 'Сохранить настройки' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Настройки сохранены' })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('settings.png'), fullPage: true })
  await page.goto('/tickets')
  await expect(page.getByText('Order delivery is delayed', { exact: true }).filter({ visible: true })).toBeVisible()
  await expect(page.getByText('Заказы', { exact: true }).filter({ visible: true })).toBeVisible()
  await page.getByRole('link', { name: /Открыть/ }).filter({ visible: true }).first().click()
  await page.getByLabel('Новая заметка').fill('Confirmed tracking details with the warehouse.')
  await page.getByRole('button', { name: 'Добавить заметку' }).click()
  await page.getByRole('combobox', { name: 'Статус', exact: true }).selectOption('resolved')
  await page.reload()
  await expect(page.getByText('Confirmed tracking details with the warehouse.', { exact: true })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Статус', exact: true })).toHaveValue('resolved')
  await page.screenshot({ path: testInfo.outputPath('ticket-details.png'), fullPage: true })
})

test('demo mode and resets never change working tickets', async ({ page }, testInfo) => {
  await setup(page)
  await createTicket(page)
  await page.goto('/tickets')
  const live = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').tickets, stateKey)
  await page.getByRole('button', { name: 'Демо', exact: true }).click()
  await expect(page.getByText('Демонстрационные данные', { exact: true })).toBeVisible()
  await expect(page.getByText('Order delivery is delayed', { exact: true })).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('demo-tickets.png'), fullPage: true })
  await page.goto('/settings')
  await page.getByRole('button', { name: 'Восстановить демо', exact: true }).click()
  await page.getByTestId('confirm-action').click()
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').tickets, stateKey)).toEqual(live)
  await page.getByRole('button', { name: 'Рабочие · 1', exact: true }).click()
  await page.goto('/tickets')
  await expect(page.getByText('Order delivery is delayed', { exact: true }).filter({ visible: true })).toBeVisible()
})

test('legacy references and content survive migration without removing the old key', async ({ page }) => {
  const legacy = [{ ...mockTickets[0], title: 'Existing university request' }]
  const raw = JSON.stringify(legacy)
  await page.addInitScript(({ key, value }) => { if (!localStorage.getItem('it-helpdesk:state')) localStorage.setItem(key, value) }, { key: legacyKey, value: raw })
  await page.goto('/tickets/TCK-2401')
  await expect(page.getByRole('heading', { name: 'Existing university request', exact: true })).toBeVisible()
  expect(await page.evaluate((key) => localStorage.getItem(key), legacyKey)).toBe(raw)
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').schemaVersion, stateKey)).toBe(1)
})

test('corrupted state stays untouched until explicit backed-up recovery', async ({ page }, testInfo) => {
  await page.addInitScript((key) => { if (!localStorage.getItem(key)) localStorage.setItem(key, '{broken') }, stateKey)
  await page.goto('/dashboard')
  await expect(page.getByRole('alert')).toContainText('Исходная запись не изменена')
  expect(await page.evaluate((key) => localStorage.getItem(key), stateKey)).toBe('{broken')
  await page.screenshot({ path: testInfo.outputPath('storage-recovery.png'), fullPage: true })
  await page.getByRole('button', { name: 'Начать заново с резервной копией' }).click()
  await page.getByTestId('confirm-action').click()
  await expect(page.getByRole('button', { name: 'Создать рабочую область' })).toBeVisible()
  expect(await page.evaluate(() => Object.keys(localStorage).some((key) => key.startsWith('it-helpdesk:backup:') && localStorage.getItem(key) === '{broken'))).toBe(true)
})

test('write failure keeps form content and does not show success', async ({ page }) => {
  await setup(page)
  await page.evaluate((key) => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new DOMException('Quota reached', 'QuotaExceededError')
      return original.call(this, name, value)
    }
  }, stateKey)
  await page.getByRole('link', { name: 'Новая заявка', exact: true }).click()
  await page.getByLabel('Имя клиента').fill('Anna Customer')
  await page.getByLabel('Отдел', { exact: true }).fill('Sales')
  await page.getByLabel('Название заявки').fill('Order delivery is delayed')
  await page.getByLabel('Описание', { exact: true }).fill('The order has not arrived within the confirmed delivery period.')
  await page.getByRole('button', { name: 'Сохранить заявку' }).click()
  await expect(page.getByRole('alert')).toContainText('Не удалось сохранить изменения')
  await expect(page.getByLabel('Название заявки')).toHaveValue('Order delivery is delayed')
  await expect(page.getByText(/успешно создана/)).toHaveCount(0)
})

test('keyboard validation and mobile menu focus management', async ({ page }, testInfo) => {
  await setup(page)
  await page.getByRole('link', { name: 'Новая заявка', exact: true }).click()
  await page.getByRole('button', { name: 'Сохранить заявку' }).click()
  await expect(page.getByLabel('Имя клиента')).toBeFocused()
  if (testInfo.project.name.startsWith('mobile')) {
    await page.getByRole('button', { name: 'Открыть меню', exact: true }).click()
    const menu = page.getByRole('dialog', { name: 'Навигация' })
    await expect(menu).toBeVisible()
    const menuBox = await menu.boundingBox()
    expect(menuBox?.y).toBe(0)
    await expect(menu.getByRole('button', { name: 'Закрыть меню', exact: true })).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(page.getByRole('link', { name: 'Настройки', exact: true })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(menu.getByRole('button', { name: 'Закрыть меню', exact: true })).toBeFocused()
    await page.screenshot({ path: testInfo.outputPath('mobile-navigation.png') })
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Открыть меню', exact: true })).toBeFocused()
  }
})

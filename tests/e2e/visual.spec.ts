import { expect, test } from '@playwright/test'
import { LANGUAGE_KEY } from '../../src/i18n/preferences'
import { assertNoOverflow, projectLocale, seedPhase1, stateKey } from './localeFixtures'

test('stable multilingual screenshots and theme contrast', async ({ page }, info) => {
  test.setTimeout(60000)
  const locale = projectLocale(info)
  const dark = info.project.metadata.theme === 'dark'
  await page.addInitScript(({ language, key, theme }) => {
    localStorage.setItem(key, language)
    localStorage.setItem('it-helpdesk:theme', theme)
  }, { language: locale, key: LANGUAGE_KEY, theme: dark ? 'dark' : 'light' })
  const { data, raw } = await seedPhase1(page)
  const ticket = data.tickets[0]
  if (!ticket) throw new Error('invalid_fixture')
  for (const [name, path] of [
    ['dashboard', '/dashboard'], ['tickets', '/tickets'], ['create', '/tickets/new'],
    ['details', `/tickets/${ticket.id}`], ['settings', '/settings'],
  ] as const) {
    await page.goto(path)
    await expect(page.locator('html')).toHaveAttribute('data-theme', dark ? 'dark' : 'light')
    await expect(page.locator('.page:not([role="status"])')).toBeVisible()
    await expect(page.locator('.page:not([role="status"])')).toHaveCSS('opacity', '1')
    for (const card of await page.locator('.card').all()) await expect(card).toHaveCSS('opacity', '1')
    await page.evaluate(async () => {
      await document.fonts.ready
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    })
    await expect.poll(async () => (await page.locator('.navbar').boundingBox())?.y).toBe(0)
    await assertNoOverflow(page)
    await page.screenshot({ path: info.outputPath(`${name}.png`), fullPage: true, animations: 'disabled' })
    if (name === 'details') await page.screenshot({ path: info.outputPath('details-viewport.png'), animations: 'disabled' })
  }
  await expect(page.locator('main input[placeholder]').first()).toBeVisible()
  const contrasts = await page.evaluate(() => {
    const color = (value: string) => {
      const sample = document.createElement('span')
      sample.style.color = value
      document.body.append(sample)
      const rgb = getComputedStyle(sample).color.match(/[\d.]+/g)?.slice(0, 3).map(Number) ?? []
      sample.remove()
      const linear = rgb.map((channel) => {
        const value = channel / 255
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * (linear[0] ?? 0) + 0.7152 * (linear[1] ?? 0) + 0.0722 * (linear[2] ?? 0)
    }
    const ratio = (foreground: string, background: string) => {
      const a = color(foreground)
      const b = color(background)
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    }
    const results = ['--text', '--muted'].map((token) => ({ name: token, ratio: ratio(`var(${token})`, 'var(--surface)') }))
    const input = document.querySelector('input[placeholder]')
    if (!input) throw new Error('missing_placeholder_fixture')
    results.push({ name: 'placeholder', ratio: ratio(getComputedStyle(input, '::placeholder').color, getComputedStyle(input).backgroundColor) })
    return results
  })
  for (const contrast of contrasts) expect(contrast.ratio, contrast.name).toBeGreaterThanOrEqual(4.5)
  expect(await page.evaluate((key) => localStorage.getItem(key), stateKey)).toBe(raw)
})

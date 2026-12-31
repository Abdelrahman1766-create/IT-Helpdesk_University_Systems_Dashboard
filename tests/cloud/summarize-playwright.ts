import { readFileSync, writeFileSync } from 'node:fs'

interface BrowserError { message?: string; stack?: string }
interface BrowserResult { status?: string; duration?: number; retry?: number; errors?: BrowserError[]; error?: BrowserError }
interface BrowserTest { projectName?: string; status?: string; results?: BrowserResult[] }
interface BrowserSpec { file?: string; line?: number; title?: string; tests?: BrowserTest[] }
interface BrowserSuite { file?: string; specs?: BrowserSpec[]; suites?: BrowserSuite[] }

const allowedFile = /^(ai|automation|knowledge|monitoring|workspace)\.spec\.ts$/u

const testFile = (file: unknown) => {
  if (typeof file !== 'string') return null
  const basename = file.replaceAll('\\', '/').split('/').at(-1) ?? ''
  return allowedFile.test(basename) ? basename : null
}

const staticTitle = (spec: BrowserSpec, file: string | null) => {
  if (!file || !Number.isInteger(spec.line) || !spec.line || typeof spec.title !== 'string') return null
  try {
    const sourceLine = readFileSync(new URL(`../e2e/${file}`, import.meta.url), 'utf8').split(/\r?\n/u)[spec.line - 1]
    return sourceLine?.includes(`test('${spec.title}'`) ? spec.title : null
  } catch { return null }
}

const resultErrors = (results: BrowserResult[]) => results.flatMap((result) =>
  result.errors?.length ? result.errors : result.error ? [result.error] : [])

const errorKind = (errors: BrowserError[]) => {
  const message = errors.map((item) => item.message ?? '').join('\n')
  if (/timeout|timed out/iu.test(message)) return 'timeout'
  if (/strict mode violation/iu.test(message)) return 'ambiguous_locator'
  if (/expect\(|AssertionError/iu.test(message)) return 'assertion'
  if (/net::ERR_|page\.goto|route\.fulfill/iu.test(message)) return 'navigation_or_network'
  return 'other'
}

const safeFrames = (errors: BrowserError[]) => [...new Set(errors.flatMap((item) =>
  [...(item.stack ?? '').replaceAll('\\', '/').matchAll(/(?:tests\/e2e\/)?(ai|automation|knowledge|monitoring|workspace)\.spec\.ts:(\d{1,5}):(\d{1,4})/gu)]
    .map((match) => `${match[1]}.spec.ts:${match[2]}:${match[3]}`)))].slice(0, 3)

const ansiEscape = new RegExp(`${String.fromCodePoint(27)}\\[[0-9;]*m`, 'gu')
const sanitizeText = (value: string) => value.replace(ansiEscape, '')
  .replace(/(?:github_pat_|gh[pousr]_)[A-Za-z0-9_]{12,}|AIza[0-9A-Za-z_-]{30,}|(?<![A-Za-z0-9])sk-[A-Za-z0-9]{20,}/gu, '[REDACTED_TOKEN]')
  .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/giu, '[REDACTED_EMAIL]')
  .replace(/\b(?:[A-Z0-9_]*(?:API[_-]?KEY|PASSWORD|SECRET|TOKEN))\s*[:=]\s*[^\s,;]+/giu, '[REDACTED_CREDENTIAL]')
  .replace(/Authorization\s*:\s*Bearer\s+\S+/giu, 'Authorization: [REDACTED_TOKEN]')
  .replace(/\/home\/runner\/work\/[^/\s]+\/[^/\s]+\//gu, '')
  .replace(/(?:\/[A-Za-z0-9._-]+)+\/tests\/e2e\//gu, 'tests/e2e/')
  .replace(/[A-Za-z]:[\\/]Users[\\/][^\\/\s]+[\\/]/giu, '<user>/')
  .replace(/\/Users\/[^/\s]+\//gu, '<user>/')
  .slice(0, 5000)

export const sanitizePlaywrightResults = (value: unknown) => {
  if (!value || typeof value !== 'object' || !Array.isArray((value as { suites?: unknown }).suites)) throw new Error('invalid_playwright_report')
  const scrub = (item: unknown, key = ''): unknown => {
    if (key === 'stdout' || key === 'stderr') return []
    if (key === 'body') return '[REDACTED_ATTACHMENT_BODY]'
    if (key === 'env') return '[REDACTED_ENV]'
    if (typeof item === 'string') return sanitizeText(item)
    if (Array.isArray(item)) return item.map((entry) => scrub(entry))
    if (!item || typeof item !== 'object') return item
    return Object.fromEntries(Object.entries(item).map(([name, entry]) => [name, scrub(entry, name)]))
  }
  const report = scrub(value) as { suites: BrowserSuite[]; [key: string]: unknown }
  const visit = (suite: BrowserSuite) => {
    const suiteFile = testFile(suite.file)
    if (suite.file !== undefined) suite.file = suiteFile ?? ''
    for (const spec of suite.specs ?? []) {
      const file = testFile(spec.file ?? suiteFile)
      spec.title = staticTitle(spec, file) ?? 'unidentified_test'
      spec.file = file ?? ''
    }
    for (const child of suite.suites ?? []) visit(child)
  }
  report.suites.forEach(visit)
  return { ...report, kind: 'helpdesk-playwright-results', schemaVersion: 1, inference: 'simulated-browser-responses' }
}

export const summarizePlaywright = (value: unknown) => {
  const counts = { passed: 0, failed: 0, skipped: 0 }
  const projects = new Map<string, { passed: number; failed: number; skipped: number }>()
  const failures: Array<{ project: string; test: string; file: string | null; line: number | null; errorKind: string; frames: string[] }> = []
  const visit = (suite: BrowserSuite) => {
    for (const spec of suite.specs ?? []) for (const test of spec.tests ?? []) {
      const name = typeof test.projectName === 'string' && /^[a-z-]{1,40}$/.test(test.projectName) ? test.projectName : 'unknown'
      const project = projects.get(name) ?? { passed: 0, failed: 0, skipped: 0 }
      const results = test.results ?? []
      const outcome = results.some((result) => result.status === 'passed') ? 'passed' :
        results.some((result) => result.status === 'failed' || result.status === 'timedOut' || result.status === 'interrupted') ? 'failed' : 'skipped'
      counts[outcome] += 1
      project[outcome] += 1
      projects.set(name, project)
      if (outcome === 'failed' && failures.length < 100) {
        const file = testFile(spec.file)
        const errors = resultErrors(results)
        failures.push({ project: name, test: staticTitle(spec, file) ?? 'unidentified_test', file,
          line: file && Number.isInteger(spec.line) ? spec.line! : null, errorKind: errorKind(errors), frames: safeFrames(errors) })
      }
    }
    for (const child of suite.suites ?? []) visit(child)
  }
  if (!value || typeof value !== 'object' || !Array.isArray((value as { suites?: unknown }).suites)) throw new Error('invalid_playwright_report')
  for (const suite of (value as { suites: BrowserSuite[] }).suites) visit(suite)
  return { kind: 'helpdesk-cloud-browser-summary', schemaVersion: 1, inference: 'simulated-browser-responses',
    total: counts.passed + counts.failed + counts.skipped,
    ...counts, projects: [...projects].map(([name, result]) => ({ name, ...result })), failures }
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('/summarize-playwright.ts')) {
  const [input, output, details] = process.argv.slice(2)
  if (!input || !output || !details) throw new Error('Input, summary and details paths required')
  try {
    const raw: unknown = JSON.parse(readFileSync(input, 'utf8'))
    writeFileSync(output, JSON.stringify(summarizePlaywright(raw), null, 2))
    writeFileSync(details, JSON.stringify(sanitizePlaywrightResults(raw), null, 2))
  } catch {
    writeFileSync(output, JSON.stringify({ kind: 'helpdesk-cloud-browser-summary', schemaVersion: 1,
      inference: 'simulated-browser-responses', status: 'report_unavailable' }, null, 2))
    writeFileSync(details, JSON.stringify({ kind: 'helpdesk-playwright-results', schemaVersion: 1,
      inference: 'simulated-browser-responses', status: 'report_unavailable' }, null, 2))
    process.exitCode = 1
  }
}

import { readFileSync, writeFileSync } from 'node:fs'

interface BrowserError { message?: string; stack?: string }
interface BrowserTest { projectName?: string; results?: Array<{ status?: string; duration?: number; errors?: BrowserError[] }> }
interface BrowserSpec { file?: string; line?: number; title?: string; tests?: BrowserTest[] }
interface BrowserSuite { specs?: BrowserSpec[]; suites?: BrowserSuite[] }

const testFile = (file: unknown) => {
  if (typeof file !== 'string') return null
  const match = file.replaceAll('\\', '/').match(/(?:^|\/)tests\/e2e\/(ai|automation|knowledge|monitoring|workspace)\.spec\.ts$/)
  return match ? `${match[1]}.spec.ts` : null
}

const staticTitle = (spec: BrowserSpec, file: string | null) => {
  if (!file || !Number.isInteger(spec.line) || !spec.line || typeof spec.title !== 'string') return null
  try {
    const sourceLine = readFileSync(new URL(`../e2e/${file}`, import.meta.url), 'utf8').split(/\r?\n/u)[spec.line - 1]
    return sourceLine?.includes(`test('${spec.title}'`) ? spec.title : null
  } catch { return null }
}

const errorKind = (errors: BrowserError[]) => {
  const message = errors.map((item) => item.message ?? '').join('\n')
  if (/timeout|timed out/iu.test(message)) return 'timeout'
  if (/strict mode violation/iu.test(message)) return 'ambiguous_locator'
  if (/expect\(|AssertionError/iu.test(message)) return 'assertion'
  if (/net::ERR_|page\.goto|route\.fulfill/iu.test(message)) return 'navigation_or_network'
  return 'other'
}

const safeFrames = (errors: BrowserError[]) => [...new Set(errors.flatMap((item) =>
  [...(item.stack ?? '').replaceAll('\\', '/').matchAll(/tests\/e2e\/(ai|automation|knowledge|monitoring|workspace)\.spec\.ts:(\d{1,5}):(\d{1,4})/gu)]
    .map((match) => `${match[1]}.spec.ts:${match[2]}:${match[3]}`)))].slice(0, 3)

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
        const errors = results.flatMap((result) => result.errors ?? [])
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
  const [input, output] = process.argv.slice(2)
  if (!input || !output) throw new Error('Input and output paths required')
  try {
    const raw: unknown = JSON.parse(readFileSync(input, 'utf8'))
    writeFileSync(output, JSON.stringify(summarizePlaywright(raw), null, 2))
  } catch {
    writeFileSync(output, JSON.stringify({ kind: 'helpdesk-cloud-browser-summary', schemaVersion: 1,
      inference: 'simulated-browser-responses', status: 'report_unavailable' }, null, 2))
    process.exitCode = 1
  }
}

import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { freemem } from 'node:os'
import { performance } from 'node:perf_hooks'
import { analyzeTicket } from '../../server/aiService'
import type { AiInput } from '../../src/domain/aiContract'

const base = JSON.parse(readFileSync(new URL('../../docs/examples/ai-input.json', import.meta.url), 'utf8')) as AiInput
const categories = ['account', 'hardware', 'network', 'software'].map((id) => ({ id }))

// Fictional tickets, with the current category deliberately set to account for every case.
// Explicit cases have one dominant cause; the last case lacks evidence to choose a category.
const cases = [
  { locale: 'en', expected: 'hardware', title: 'Barcode scanner stops reading', description: 'The scanner cable is visibly damaged. Two other scanners work on the same computer.' },
  { locale: 'en', expected: 'software', title: 'Spreadsheet closes on local save', description: 'The spreadsheet application crashes when saving to the local disk. Other applications and the network work.' },
  { locale: 'en', expected: 'network', title: 'Library Wi-Fi unavailable', description: 'Several laptops lose Wi-Fi in the library. Their applications work when connected by cable.' },
  { locale: 'ar', expected: 'hardware', title: 'الطابعة تسحب الورق ثم تتوقف', description: 'تتوقف الطابعة بسبب انحشار الورق داخلها. الطباعة على جهاز آخر تعمل بشكل طبيعي.' },
  { locale: 'ar', expected: 'software', title: 'برنامج الجداول يغلق عند الحفظ', description: 'يغلق برنامج الجداول عند حفظ ملف على القرص المحلي. بقية البرامج والاتصال بالشبكة يعملان.' },
  { locale: 'ar', expected: 'network', title: 'انقطاع الواي فاي في المبنى', description: 'أجهزة متعددة لا تتصل بشبكة الواي فاي في المبنى، بينما تعمل البرامج المحلية والاتصال السلكي.' },
  { locale: 'ru', expected: 'hardware', title: 'Клавиатура не реагирует', description: 'Клавиатура не работает после замены батареек и при подключении к другому компьютеру. Другие клавиатуры работают.' },
  { locale: 'ru', expected: 'software', title: 'Программа закрывается при открытии отчёта', description: 'После обновления приложение аварийно закрывается при открытии локального отчёта. Интернет и другие программы работают.' },
  { locale: 'ru', expected: 'network', title: 'VPN обрывается у нескольких сотрудников', description: 'VPN-соединение обрывается у нескольких сотрудников. Локальные приложения продолжают работать.' },
  { locale: 'fr', expected: 'hardware', title: 'Webcam non reconnue sur deux ordinateurs', description: 'La même webcam ne fonctionne sur aucun des deux ordinateurs testés. Les autres webcams y fonctionnent.' },
  { locale: 'fr', expected: 'software', title: 'Erreur dans le formulaire de congés', description: 'Le formulaire refuse des dates valides avec une erreur de validation. Les autres pages et le réseau fonctionnent.' },
  { locale: 'fr', expected: 'network', title: 'Résolution DNS en panne', description: 'Plusieurs postes ne résolvent plus les noms DNS; les mêmes services restent accessibles par adresse IP.' },
  { locale: 'en', expected: null, title: 'Portal cannot be opened', description: 'The portal does not open. No error message, device, connection status, or sign-in details were provided.' },
] as const

const phase = process.argv[2]
if (phase !== 'baseline' && phase !== 'after' && phase !== 'probe') throw new Error('Use: tsx tests/manual/compare-ollama.ts baseline|after|probe [limit] [case]')
const limit = process.argv[3] ? Number(process.argv[3]) : cases.length
if (!Number.isInteger(limit) || limit < 1 || limit > cases.length) throw new Error('Invalid case limit')
const selectedCase = process.argv[4] ? Number(process.argv[4]) : null
if (selectedCase !== null && (!Number.isInteger(selectedCase) || selectedCase < 1 || selectedCase > limit)) throw new Error('Invalid case number')

const results = []
const outputPath = `test-results/ai-classification-${phase}${selectedCase !== null ? `-case${selectedCase}` : limit === cases.length ? '' : '-smoke'}.json`
mkdirSync('test-results', { recursive: true })
const stopModel = () => {
  try {
    const ollama = `${process.env.LOCALAPPDATA}\\Programs\\Ollama\\ollama.exe`
    execFileSync(ollama, ['stop', 'qwen3:1.7b'], { stdio: 'ignore' })
  } catch { /* Ollama may already have unloaded the model. */ }
}
for (const [index, item] of cases.slice(0, limit).entries()) {
  if (selectedCase !== null && index + 1 !== selectedCase) continue
  const input: AiInput = {
    ...base,
    preferredOutputLanguage: item.locale,
    categories,
    tickets: [{
      ...base.tickets[0]!,
      id: `60000000-0000-4000-8000-0000000000${String(index + 2).padStart(2, '0')}`,
      reference: `BENCH-${index + 1}`,
      title: item.title,
      description: item.description,
      category: 'account',
      priority: 'medium',
    }],
  }
  const started = performance.now()
  try {
    const response = await analyzeTicket(input, { ...process.env, AI_PROVIDER: 'ollama', OLLAMA_MODEL: 'qwen3:1.7b' })
    const analysis = response.analysis
    const result = {
      case: index + 1, locale: item.locale, expected: item.expected,
      actual: analysis.suggestedCategory ?? null, valid: true,
      confidence: analysis.confidence,
      seconds: Math.round((performance.now() - started) / 100) / 10,
      freeRamMB: Math.round(freemem() / 1024 / 1024),
      summary: analysis.summary, explanation: analysis.explanation,
      humanReviewRequired: analysis.humanReviewRequired,
    }
    results.push(result)
    console.log(JSON.stringify(result))
  } catch (error) {
    const result = {
      case: index + 1, locale: item.locale, expected: item.expected,
      actual: null, valid: false,
      seconds: Math.round((performance.now() - started) / 100) / 10,
      freeRamMB: Math.round(freemem() / 1024 / 1024),
      error: error instanceof Error ? error.message : String(error),
    }
    results.push(result)
    console.log(JSON.stringify(result))
  }
  stopModel()
  writeFileSync(outputPath, JSON.stringify({ model: 'qwen3:1.7b', phase, cases: results }, null, 2))
}

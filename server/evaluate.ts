import { readFileSync } from 'node:fs'
import { freemem } from 'node:os'
import { analyzeTicket } from './aiService'
import { scoreEvaluation, type EvaluationCase, type EvaluationPrediction } from '../src/domain/aiEvaluation'
import type { AiInput } from '../src/domain/aiContract'

const minimumFreeBytes = 3 * 1024 ** 3

const run = async () => {
  if (process.env.AI_PROVIDER !== 'ollama') throw new Error('Set AI_PROVIDER=ollama for real model evaluation.')
  if (freemem() < minimumFreeBytes) throw new Error(`Memory safety stop: ${(freemem() / 1024 ** 3).toFixed(2)} GB free; 3 GB required.`)
  const cases = JSON.parse(readFileSync(new URL('../tests/fixtures/ai-evaluation.json', import.meta.url), 'utf8')) as EvaluationCase[]
  const base = JSON.parse(readFileSync(new URL('../docs/examples/ai-input.json', import.meta.url), 'utf8')) as AiInput
  const predictions: EvaluationPrediction[] = []
  for (const [index, item] of cases.entries()) {
    if (freemem() < minimumFreeBytes) throw new Error(`Memory safety stop before case ${index + 1}.`)
    const ticket = { ...base.tickets[0]!, id: `60000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      reference: `EVAL-${index + 1}`, title: item.title, description: item.description, category: 'other', priority: 'medium' as const }
    const input: AiInput = { ...base, preferredOutputLanguage: item.locale, tickets: [ticket],
      categories: [{ id: 'hardware' }, { id: 'software' }, { id: 'network' }, { id: 'other' }] }
    const started = performance.now()
    const result = await analyzeTicket(input)
    predictions.push({ id: item.id, category: result.analysis.suggestedCategory ?? null, priority: result.analysis.suggestedPriority ?? null })
    process.stdout.write(`${item.id}: ${(performance.now() - started).toFixed(0)} ms; category=${predictions.at(-1)?.category ?? 'withheld'}\n`)
  }
  process.stdout.write(`${JSON.stringify({ provider: 'ollama', model: process.env.OLLAMA_MODEL ?? 'qwen3:1.7b', score: scoreEvaluation(cases, predictions) }, null, 2)}\n`)
}

run().catch((error: unknown) => { process.stderr.write(`${error instanceof Error ? error.message : 'Evaluation failed'}\n`); process.exitCode = 1 })

import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { scoreEvaluation, type EvaluationCase, type EvaluationPrediction } from '../../src/domain/aiEvaluation'

const cases = JSON.parse(readFileSync('tests/fixtures/ai-evaluation.json', 'utf8')) as EvaluationCase[]

describe('fictional classification evaluation', () => {
  it('covers four languages, three categories and deliberate abstentions', () => {
    expect(new Set(cases.map((item) => item.locale))).toEqual(new Set(['en', 'ar', 'ru', 'fr']))
    expect(new Set(cases.map((item) => item.expectedCategory))).toEqual(new Set(['hardware', 'software', 'network', null]))
    expect(new Set(cases.map((item) => item.id)).size).toBe(cases.length)
  })
  it('scores categories, priorities and abstentions without treating omitted predictions as correct', () => {
    const predictions: EvaluationPrediction[] = cases.map((item) => ({ id: item.id, category: item.expectedCategory, priority: item.expectedPriority }))
    expect(scoreEvaluation(cases, predictions)).toMatchObject({ total: 8, categoryCorrect: 8, categoryAccuracy: 1, priorityCorrect: 8, abstentionsCorrect: 2 })
    predictions[0]!.category = null
    expect(scoreEvaluation(cases, predictions).categoryCorrect).toBe(7)
    predictions[1]!.category = 'invalid'
    expect(scoreEvaluation(cases, predictions).categoryCorrect).toBe(6)
    expect(() => scoreEvaluation(cases, predictions.slice(1))).toThrow('incomplete_predictions')
  })
})

import type { SupportedLocale } from '../types/locale'

export interface EvaluationCase {
  id: string
  locale: SupportedLocale
  title: string
  description: string
  expectedCategory: 'hardware' | 'software' | 'network' | null
  expectedPriority: 'low' | 'medium' | 'high' | null
}

export interface EvaluationPrediction { id: string; category: string | null; priority: string | null }

export const scoreEvaluation = (cases: readonly EvaluationCase[], predictions: readonly EvaluationPrediction[]) => {
  const byId = new Map(predictions.map((item) => [item.id, item]))
  if (byId.size !== predictions.length || cases.some((item) => !byId.has(item.id)) || predictions.length !== cases.length) throw new Error('incomplete_predictions')
  const categoryCorrect = cases.filter((item) => byId.get(item.id)?.category === item.expectedCategory).length
  const priorityCorrect = cases.filter((item) => byId.get(item.id)?.priority === item.expectedPriority).length
  const abstentionsCorrect = cases.filter((item) => item.expectedCategory === null && byId.get(item.id)?.category === null).length
  return { total: cases.length, categoryCorrect, categoryAccuracy: cases.length ? categoryCorrect / cases.length : 0,
    priorityCorrect, priorityAccuracy: cases.length ? priorityCorrect / cases.length : 0,
    abstentionsCorrect, abstentionsExpected: cases.filter((item) => item.expectedCategory === null).length }
}

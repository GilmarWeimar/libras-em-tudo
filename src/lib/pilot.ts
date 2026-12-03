import type { Letter, Prediction } from './types'

export const MODEL_VERSION = 'prototype-dtw-v2'
export type Trial = {
  expected: Letter | 'none'
  predicted: Letter | null
  source: Prediction['source']
  score: number
  elapsedMs: number
  fps: number
}
export function summarizeTrials(trials: Trial[]) {
  const correct = trials.filter((t) => t.expected === 'none' ? t.predicted === null : t.expected === t.predicted).length
  const letters = trials.filter((t) => t.expected !== 'none')
  const negatives = trials.filter((t) => t.expected === 'none')
  return {
    total: trials.length, correct,
    agreement: trials.length ? correct / trials.length : null,
    rejection: letters.length ? letters.filter((t) => !t.predicted).length / letters.length : null,
    falsePositive: negatives.length ? negatives.filter((t) => t.predicted).length / negatives.length : null,
    meanResponseMs: trials.length ? trials.reduce((n, t) => n + t.elapsedMs, 0) / trials.length : null,
    confusion: trials.reduce<Record<string, number>>((result, t) => {
      const key = `${t.expected} → ${t.predicted ?? 'none'}`
      result[key] = (result[key] ?? 0) + 1
      return result
    }, {}),
  }
}

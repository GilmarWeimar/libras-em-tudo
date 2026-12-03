import { describe, expect, it } from 'vitest'
import { motionPrediction, personalPrediction } from './classifier'
import type { TrainingSample } from './types'

function sample(label: 'A' | 'B', value: number, index: number): TrainingSample {
  return { id: `${label}-${index}`, label, features: Array(63).fill(value), createdAt: 1 }
}

describe('classificador personalizado', () => {
  const samples = [
    ...Array.from({ length: 6 }, (_, index) => sample('A', 0.05 + index * 0.002, index)),
    ...Array.from({ length: 6 }, (_, index) => sample('B', 0.8 + index * 0.002, index)),
  ]

  it('seleciona a classe vizinha mais próxima', () => {
    expect(personalPrediction(Array(63).fill(0.06), samples).label).toBe('A')
    expect(personalPrediction(Array(63).fill(0.81), samples).label).toBe('B')
  })

  it('rejeita uma pose muito distante da base', () => {
    expect(personalPrediction(Array(63).fill(4), samples).label).toBeNull()
  })
  it('rejeita duas classes indistinguíveis', () => {
    expect(personalPrediction(Array(63).fill(.1), [sample('A', .1, 1), sample('B', .1, 2)]).label).toBeNull()
  })
  it('não trata uma letra dinâmica como pose estática', () => {
    expect(personalPrediction(Array(63).fill(.1), [{ ...sample('A', .1, 1), label: 'J' }]).label).toBeNull()
  })
  it('não usa movimentos legados como sequências com trajetória', () => {
    const frames = Array.from({ length: 16 }, (_, i) => Array(63).fill(i * .03))
    expect(motionPrediction(frames, [{ id: 'legacy', label: 'J', frames, createdAt: 1 }]).label).toBeNull()
  })
  it('reconhece uma trajetória calibrada e rejeita a mesma mão parada', () => {
    const frames = Array.from({ length: 32 }, (_, i) => [...Array(63).fill(.1), i * .015, 0, .2, 0, -1, 0])
    const template = { id: 'v2', label: 'Z' as const, encoding: 'trajectory-v2' as const, frames, createdAt: 1 }
    expect(motionPrediction(frames, [template]).label).toBe('Z')
    expect(motionPrediction(Array.from({ length: 32 }, () => frames[0]), [template]).label).toBeNull()
  })
})

import { describe, expect, it } from 'vitest'
import { motionEnergy, motionLandmarks, normalizeLandmarks, resampleSequence, rmsDistance, sequenceDistance } from './features'
import type { Landmark } from './types'

function hand(offsetX = 0, offsetY = 0, scale = 1): Landmark[] {
  return Array.from({ length: 21 }, (_, index) => ({
    x: offsetX + ((index % 4) * 0.03 + Math.floor(index / 4) * 0.006) * scale,
    y: offsetY - (index * 0.018) * scale,
    z: (index % 3) * 0.004 * scale,
  }))
}

describe('normalização dos landmarks', () => {
  it('remove translação e escala da mão', () => {
    const base = normalizeLandmarks(hand(), 'Right')
    const moved = normalizeLandmarks(hand(0.4, -0.2, 2.3), 'Right')
    expect(rmsDistance(base, moved)).toBeLessThan(1e-6)
  })

  it('sempre produz 63 características para uma mão', () => {
    expect(normalizeLandmarks(hand())).toHaveLength(63)
    expect(normalizeLandmarks([])).toEqual([])
  })
})

describe('sequências temporais', () => {
  it('preserva deslocamento com dedos imóveis e rejeita ausência de movimento', () => {
    const moving = Array.from({ length: 32 }, (_, i) => motionLandmarks(hand(i * .01, 0)))
    const still = Array.from({ length: 32 }, () => motionLandmarks(hand()))
    expect(motionEnergy(moving)).toBeGreaterThan(.009)
    expect(motionEnergy(still)).toBe(0)
    expect(sequenceDistance(moving, still)).toBeGreaterThan(.05)
  })
  it('compara a trajetória independentemente da posição inicial e da escala', () => {
    const a = Array.from({ length: 32 }, (_, i) => motionLandmarks(hand(i * .01, 0)))
    const b = Array.from({ length: 32 }, (_, i) => motionLandmarks(hand(.3 + i * .02, .2, 2)))
    expect(sequenceDistance(a, b)).toBeLessThan(1e-5)
    expect(sequenceDistance(a, [...a].reverse())).toBeGreaterThan(.05)
  })
  it('reamostra um gesto com o tamanho solicitado', () => {
    const sequence = [[0, 0], [1, 1], [2, 2]]
    const result = resampleSequence(sequence, 5)
    expect(result).toHaveLength(5)
    expect(result[0]).toEqual([0, 0])
    expect(result[2]).toEqual([1, 1])
    expect(result[4]).toEqual([2, 2])
  })

  it('distingue uma pose parada de um movimento', () => {
    const still = Array.from({ length: 12 }, () => Array(63).fill(0))
    const moving = still.map((frame, index) => {
      const next = [...frame]
      next[8 * 3] = index * 0.03
      return next
    })
    expect(motionEnergy(still)).toBe(0)
    expect(motionEnergy(moving)).toBeGreaterThan(0)
  })
})

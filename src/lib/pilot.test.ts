import { describe, expect, it } from 'vitest'
import { summarizeTrials, type Trial } from './pilot'

describe('relatório do piloto', () => {
  it('não inventa uma taxa sem observações', () => {
    expect(summarizeTrials([]).agreement).toBeNull()
    expect(summarizeTrials([]).falsePositive).toBeNull()
  })
  it('separa erros, rejeições e falsos positivos com denominadores corretos', () => {
    const trial = (expected: Trial['expected'], predicted: Trial['predicted']): Trial => ({ expected, predicted, score: .7, source: 'starter', elapsedMs: 1000, fps: 20 })
    const result = summarizeTrials([trial('B', 'B'), trial('B', null), trial('none', 'B'), trial('none', null)])
    expect(result.agreement).toBe(.5)
    expect(result.rejection).toBe(.5)
    expect(result.falsePositive).toBe(.5)
    expect(result.confusion['B → none']).toBe(1)
  })
})

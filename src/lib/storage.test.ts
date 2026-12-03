import { afterEach, describe, expect, it, vi } from 'vitest'
import { EMPTY_DATASET, loadDataset, parseDataset, saveDataset } from './storage'
const pose = { id: 'one', label: 'B', createdAt: 1, features: Array(63).fill(.1) }
afterEach(() => vi.unstubAllGlobals())
describe('importação e persistência', () => {
  it('recusa estrutura incompleta, vetores inválidos, letras e ids repetidos', () => {
    for (const samples of [[{ ...pose, features: [1, 2] }], [{ ...pose, label: 'script' }], [{ ...pose, features: Array(63).fill(null) }], [pose, pose]]) {
      expect(() => parseDataset(JSON.stringify({ ...EMPTY_DATASET, samples }))).toThrow()
    }
  })
  it('aceita bases legadas sem descartar os movimentos', () => {
    const legacy = { ...EMPTY_DATASET, samples: [pose], motions: [{ id: 'm', label: 'J', createdAt: 1, frames: Array.from({ length: 16 }, () => Array(63).fill(.1)) }] }
    expect(parseDataset(JSON.stringify(legacy))).toEqual(legacy)
  })
  it('não sobrescreve dados corrompidos existentes silenciosamente', () => {
    const setItem = vi.fn()
    vi.stubGlobal('localStorage', { getItem: () => '{broken', setItem })
    expect(saveDataset(EMPTY_DATASET)).toBe(false)
    expect(setItem).not.toHaveBeenCalled()
  })
  it('sobrevive a armazenamento negado ou cheio', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw Error('denied') }, setItem: () => { throw Error('quota') } })
    expect(loadDataset()).toEqual(EMPTY_DATASET)
    expect(saveDataset(EMPTY_DATASET)).toBe(false)
  })
})

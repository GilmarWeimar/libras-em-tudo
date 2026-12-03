import { describe, expect, it } from 'vitest'
import { applyGestureTypingKey, resolveGestureTypingKey } from './gestureTyping'
import type { Prediction } from './types'

const prediction: Prediction = { label: 'L', confidence: 0.8, source: 'personal' }

describe('teclado gestual', () => {
  it('prioriza as áreas laterais de comando', () => {
    expect(resolveGestureTypingKey(0.1, 0.5, prediction)).toBe('backspace')
    expect(resolveGestureTypingKey(0.9, 0.5, prediction)).toBe('space')
    expect(resolveGestureTypingKey(0.5, 0.9, prediction)).toBe('speak')
  })

  it('usa a letra reconhecida no centro', () => {
    expect(resolveGestureTypingKey(0.5, 0.5, prediction)).toBe('L')
    expect(resolveGestureTypingKey(0.5, 0.5, { ...prediction, confidence: 0.4 })).toBeNull()
  })

  it('edita o texto sem criar espaços repetidos', () => {
    expect(applyGestureTypingKey('OLA', 'space')).toBe('OLA ')
    expect(applyGestureTypingKey('OLA ', 'space')).toBe('OLA ')
    expect(applyGestureTypingKey('OLA', 'backspace')).toBe('OL')
    expect(applyGestureTypingKey('OL', 'A')).toBe('OLA')
    expect(applyGestureTypingKey('OLA', 'speak')).toBe('OLA')
  })
})

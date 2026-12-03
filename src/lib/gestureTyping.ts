import type { Letter, Prediction } from './types'

export type GestureTypingKey = Letter | 'space' | 'backspace' | 'speak' | null

export const DEFAULT_TYPING_DWELL_MS = 1100
export const TYPING_RELEASE_MS = 450

export function resolveGestureTypingKey(displayWristX: number, displayWristY: number, prediction: Prediction): GestureTypingKey {
  if (displayWristX < 0.17) return 'backspace'
  if (displayWristX > 0.83) return 'space'
  if (displayWristY > 0.84) return 'speak'
  if (prediction.label && prediction.confidence >= 0.6) return prediction.label
  return null
}

export function applyGestureTypingKey(text: string, key: Exclude<GestureTypingKey, null>): string {
  if (key === 'backspace') return text.slice(0, -1)
  if (key === 'space') return text.endsWith(' ') || text.length === 0 ? text : `${text} `
  if (key === 'speak') return text
  return `${text}${key}`
}

export function gestureKeyLabel(key: GestureTypingKey): string {
  if (key === 'backspace') return 'Apagar'
  if (key === 'space') return 'Espaço'
  if (key === 'speak') return 'Falar texto'
  return key ?? 'Aguardando'
}

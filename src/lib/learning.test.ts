import { describe, expect, it } from 'vitest'
import { acceptSuggestion, wordSuggestions } from './learning'

describe('sugestões de palavras', () => {
  it('sugere a partir da palavra atual', () => {
    expect(wordSuggestions('OLA LI')).toContain('LIBRAS')
  })

  it('substitui somente a palavra atual', () => {
    expect(acceptSuggestion('OLA LIB', 'LIBRAS')).toBe('OLA LIBRAS ')
  })
})

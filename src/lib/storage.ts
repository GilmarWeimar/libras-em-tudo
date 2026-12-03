import type { TrainingDataset } from './types'

const STORAGE_KEY = 'libras-em-tudo.dataset.v1'
export const EMPTY_DATASET: TrainingDataset = { version: 1, samples: [], motions: [] }

export const MAX_IMPORT_BYTES = 8 * 1024 * 1024
export function readPreference(key: string, fallback: string): string {
  try { return localStorage.getItem(key) ?? fallback } catch { return fallback }
}
export function writePreference(key: string, value: string): boolean {
  try { localStorage.setItem(key, value); return true } catch { return false }
}
function vector(value: unknown, length: number): value is number[] {
  return Array.isArray(value) && value.length === length && value.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 100)
}
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
function metadata(value: Record<string, unknown>) {
  return typeof value.id === 'string' && value.id.length > 0 && value.id.length <= 128
    && typeof value.label === 'string' && /^[A-Z]$/.test(value.label)
    && typeof value.createdAt === 'number' && Number.isFinite(value.createdAt) && value.createdAt >= 0
}
export function parseDataset(json: string): TrainingDataset {
  if (new Blob([json]).size > MAX_IMPORT_BYTES) throw new Error('O arquivo excede o limite de 8 MB.')
  const value: unknown = JSON.parse(json)
  if (!record(value) || value.version !== 1 || !Array.isArray(value.samples) || !Array.isArray(value.motions)) throw new Error('Arquivo de treinamento incompatível.')
  if (value.samples.length > 10000 || value.motions.length > 200) throw new Error('Limite: 10.000 poses e 200 movimentos.')
  if (!value.samples.every((s) => record(s) && metadata(s) && vector(s.features, 63))) throw new Error('Pose inválida: são necessários 63 valores numéricos e uma letra A–Z.')
  if (!value.motions.every((s) => record(s) && metadata(s)
    && (s.encoding === undefined || s.encoding === 'trajectory-v2')
    && Array.isArray(s.frames) && s.frames.length >= 12 && s.frames.length <= 120
    && s.frames.every((f) => vector(f, s.encoding === 'trajectory-v2' ? 69 : 63)))) throw new Error('Sequência de movimento inválida.')
  const ids = [...value.samples, ...value.motions].map((s) => s.id)
  if (new Set(ids).size !== ids.length) throw new Error('A base contém identificadores duplicados.')
  return value as unknown as TrainingDataset
}
export function loadDataset(): TrainingDataset {
  try { return parseDataset(readPreference(STORAGE_KEY, '')) } catch { return { ...EMPTY_DATASET } }
}
export function saveDataset(dataset: TrainingDataset): boolean {
  const existing = readPreference(STORAGE_KEY, '')
  if (existing) { try { parseDataset(existing) } catch { return false } }
  return writePreference(STORAGE_KEY, JSON.stringify(dataset))
}
export function clearDataset(): boolean {
  try { localStorage.removeItem(STORAGE_KEY); return true } catch { return false }
}
export function downloadJson(value: unknown, filename: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

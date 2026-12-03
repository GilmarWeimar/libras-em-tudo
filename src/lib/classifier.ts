import { motionEnergy, rmsDistance, sequenceDistance } from './features'
import type { Landmark, Letter, MotionTemplate, Prediction, TrainingSample } from './types'

export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('') as Letter[]
export const DYNAMIC_LETTERS = new Set<Letter>(['H', 'J', 'K', 'X', 'Z'])

const NONE: Prediction = { label: null, confidence: 0, source: 'none' }

function jointAngle(a: Landmark, b: Landmark, c: Landmark) {
  const ab = { x: a.x - b.x, y: a.y - b.y }
  const cb = { x: c.x - b.x, y: c.y - b.y }
  const denominator = Math.hypot(ab.x, ab.y) * Math.hypot(cb.x, cb.y)
  if (!denominator) return 0
  return Math.acos(Math.max(-1, Math.min(1, (ab.x * cb.x + ab.y * cb.y) / denominator))) * 180 / Math.PI
}

function distance(a: Landmark, b: Landmark) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
}

export function starterPrediction(points: Landmark[]): Prediction {
  if (points.length !== 21) return NONE
  const fingers = [
    jointAngle(points[5], points[6], points[8]) > 150,
    jointAngle(points[9], points[10], points[12]) > 150,
    jointAngle(points[13], points[14], points[16]) > 150,
    jointAngle(points[17], points[18], points[20]) > 150,
  ]
  const thumb = jointAngle(points[1], points[2], points[4]) > 140
    && distance(points[4], points[5]) > distance(points[3], points[5]) * 1.15
  const [index, middle, ring, pinky] = fingers
  const pinch = distance(points[4], points[8]) < distance(points[5], points[9]) * 0.42

  // F needs thumb-side/contact validation in Libras; the old pinch rule was insufficient.
  if (pinch && middle && ring && pinky) return NONE
  if (pinch && !middle && !ring && !pinky) return { label: 'O', confidence: 0.7, source: 'starter' }
  if (thumb && index && !middle && !ring && !pinky) return { label: 'L', confidence: 0.78, source: 'starter' }
  if (thumb && !index && !middle && !ring && pinky) return { label: 'Y', confidence: 0.78, source: 'starter' }
  if (!thumb && index && middle && ring && !pinky) return { label: 'W', confidence: 0.72, source: 'starter' }
  if (!thumb && index && middle && !ring && !pinky && distance(points[8], points[12]) > distance(points[5], points[9]) * 1.7) return { label: 'V', confidence: 0.74, source: 'starter' }
  if (!index && !middle && !ring && pinky) return { label: 'I', confidence: 0.74, source: 'starter' }
  if (!thumb && index && middle && ring && pinky) return { label: 'B', confidence: 0.72, source: 'starter' }
  return NONE
}

export function personalPrediction(features: number[], samples: TrainingSample[]): Prediction {
  if (!features.length || !samples.length) return NONE
  const nearest = samples.filter((sample) => !DYNAMIC_LETTERS.has(sample.label))
    .map((sample) => ({ label: sample.label, distance: rmsDistance(features, sample.features) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, Math.min(9, samples.length))

  const votes = new Map<Letter, number>()
  nearest.forEach((item) => {
    const weight = Math.exp(-item.distance * 8)
    votes.set(item.label, (votes.get(item.label) ?? 0) + weight)
  })
  const ranked = [...votes.entries()].sort((a, b) => b[1] - a[1])
  if (!ranked.length) return NONE
  const total = ranked.reduce((sum, [, value]) => sum + value, 0)
  const bestDistance = nearest.find((item) => item.label === ranked[0][0])?.distance ?? 1
  const rivalDistance = nearest.find((item) => item.label !== ranked[0][0])?.distance
  if (rivalDistance !== undefined && rivalDistance - bestDistance < 0.025) return NONE
  const agreement = ranked[0][1] / Math.max(total, 0.0001)
  const closeness = Math.exp(-bestDistance * 3.5)
  const confidence = Math.min(0.99, agreement * 0.68 + closeness * 0.32)
  if (bestDistance > 0.48 || confidence < 0.46) return NONE
  return { label: ranked[0][0], confidence, source: 'personal' }
}

export function motionPrediction(frames: number[][], templates: MotionTemplate[]): Prediction {
  if (templates.length === 0 || frames.length < 14 || motionEnergy(frames) < 0.009) return NONE
  const ranked = templates.filter((template) => DYNAMIC_LETTERS.has(template.label) && template.encoding === 'trajectory-v2')
    .map((template) => ({ label: template.label, distance: sequenceDistance(frames, template.frames) }))
    .sort((a, b) => a.distance - b.distance)
  const best = ranked[0]
  if (!best || !Number.isFinite(best.distance)) return NONE
  const second = ranked.find((item) => item.label !== best.label)
  const separation = second ? Math.max(0, (second.distance - best.distance) / Math.max(second.distance, 0.001)) : 0.5
  const sameClass = ranked.filter((item) => item.label === best.label).slice(0, 3)
  const prototypeAgreement = sameClass.length >= 2
    ? Math.exp(-(sameClass.reduce((sum, item) => sum + item.distance, 0) / sameClass.length) * 3)
    : Math.exp(-best.distance * 3)
  const confidence = Math.min(0.98, Math.exp(-best.distance * 4) * 0.55 + prototypeAgreement * 0.25 + separation * 0.2)
  if (best.distance > 0.6 || confidence < 0.58) return NONE
  return { label: best.label, confidence, source: 'motion' }
}

export function choosePrediction(...predictions: Prediction[]): Prediction {
  return predictions.reduce((best, current) => current.confidence > best.confidence ? current : best, NONE)
}

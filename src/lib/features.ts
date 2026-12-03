import type { Landmark } from './types'

const EPSILON = 1e-6

// Pose normalization alone erases wrist travel and palm rotation.
export function motionLandmarks(points: Landmark[], handedness = 'Right'): number[] {
  const pose = normalizeLandmarks(points, handedness)
  if (!pose.length) return []
  const wrist = points[0]
  const direction = handedness.toLowerCase() === 'left' ? -1 : 1
  const scale = Math.max(EPSILON, Math.hypot(points[9].x - wrist.x, points[9].y - wrist.y, points[9].z - wrist.z))
  return [...pose, wrist.x * direction, wrist.y, scale,
    (points[9].x - wrist.x) * direction / scale, (points[9].y - wrist.y) / scale, (points[9].z - wrist.z) / scale]
}

export function anchorMotion(frames: number[][]): number[][] {
  if (!frames.length || frames[0].length !== 69) return frames
  const first = frames[0]
  return frames.map((f) => [...f.slice(0, 63), (f[63] - first[63]) / Math.max(first[65], EPSILON), (f[64] - first[64]) / Math.max(first[65], EPSILON),
    Math.log(Math.max(EPSILON, f[65]) / Math.max(first[65], EPSILON)), ...f.slice(66)])
}

export function normalizeLandmarks(points: Landmark[], handedness = 'Right'): number[] {
  if (points.length !== 21) return []

  const wrist = points[0]
  const centered = points.map((point) => ({
    x: point.x - wrist.x,
    y: point.y - wrist.y,
    z: point.z - wrist.z,
  }))

  if (handedness.toLowerCase() === 'left') {
    centered.forEach((point) => { point.x *= -1 })
  }

  const palmScale = [5, 9, 13, 17]
    .map((index) => Math.hypot(centered[index].x, centered[index].y, centered[index].z))
    .reduce((sum, value) => sum + value, 0) / 4
  const scale = Math.max(palmScale, EPSILON)

  centered.forEach((point) => {
    point.x /= scale
    point.y /= scale
    point.z /= scale
  })

  const middleMcp = centered[9]
  const rotation = -Math.PI / 2 - Math.atan2(middleMcp.y, middleMcp.x)
  const cos = Math.cos(rotation)
  const sin = Math.sin(rotation)

  return centered.flatMap((point) => [
    point.x * cos - point.y * sin,
    point.x * sin + point.y * cos,
    point.z,
  ])
}

export function rmsDistance(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return Number.POSITIVE_INFINITY
  let total = 0
  for (let index = 0; index < a.length; index += 1) {
    const delta = a[index] - b[index]
    total += delta * delta
  }
  return Math.sqrt(total / a.length)
}

export function resampleSequence(frames: number[][], targetLength = 16): number[][] {
  if (frames.length === 0) return []
  if (frames.length === 1) return Array.from({ length: targetLength }, () => [...frames[0]])

  return Array.from({ length: targetLength }, (_, targetIndex) => {
    const position = (targetIndex / (targetLength - 1)) * (frames.length - 1)
    const lower = Math.floor(position)
    const upper = Math.min(Math.ceil(position), frames.length - 1)
    const mix = position - lower
    return frames[lower].map((value, featureIndex) =>
      value * (1 - mix) + frames[upper][featureIndex] * mix,
    )
  })
}

export function sequenceDistance(a: number[][], b: number[][]): number {
  if (a.length === 0 || b.length === 0) return Number.POSITIVE_INFINITY
  if (a[0].length !== b[0].length) return Number.POSITIVE_INFINITY
  const normalizedA = temporalDescriptor(resampleSequence(anchorMotion(a), 20))
  const normalizedB = temporalDescriptor(resampleSequence(anchorMotion(b), 20))
  const rows = normalizedA.length
  const columns = normalizedB.length
  const matrix = Array.from({ length: rows + 1 }, () => Array(columns + 1).fill(Number.POSITIVE_INFINITY))
  matrix[0][0] = 0
  for (let row = 1; row <= rows; row += 1) {
    for (let column = 1; column <= columns; column += 1) {
      const cost = rmsDistance(normalizedA[row - 1], normalizedB[column - 1])
      matrix[row][column] = cost + Math.min(
        matrix[row - 1][column],
        matrix[row][column - 1],
        matrix[row - 1][column - 1],
      )
    }
  }
  return matrix[rows][columns] / Math.max(rows, columns)
}

export function temporalDescriptor(frames: number[][]): number[][] {
  if (!frames.length) return []
  const tracked = [0, 4, 8, 12, 16, 20]
  return frames.map((frame, index) => {
    const previous = frames[Math.max(0, index - 1)]
    const position = tracked.flatMap((landmark) => frame.slice(landmark * 3, landmark * 3 + 3))
    const velocity = tracked.flatMap((landmark) => {
      const offset = landmark * 3
      return [frame[offset] - previous[offset], frame[offset + 1] - previous[offset + 1], frame[offset + 2] - previous[offset + 2]]
    })
    const trajectory = frame.length === 69 ? frame.slice(63).map((v) => v * 2) : []
    return [...position, ...velocity.map((value) => value * 2.5), ...trajectory]
  })
}

export function motionEnergy(frames: number[][]): number {
  if (frames.length < 4) return 0
  const trackedIndexes = [8, 12, 16, 20]
  let total = 0
  let count = 0
  for (let frame = 1; frame < frames.length; frame += 1) {
    for (const landmark of trackedIndexes) {
      const offset = landmark * 3
      total += Math.hypot(
        frames[frame][offset] - frames[frame - 1][offset],
        frames[frame][offset + 1] - frames[frame - 1][offset + 1],
      )
      count += 1
    }
  }
  const trajectory = frames[0].length === 69 ? anchorMotion(frames) : []
  let displacement = 0
  for (let i = 1; i < trajectory.length; i++) {
    displacement += rmsDistance(trajectory[i].slice(63), trajectory[i - 1].slice(63))
  }
  return Math.max(total / Math.max(count, 1), displacement / Math.max(trajectory.length - 1, 1))
}

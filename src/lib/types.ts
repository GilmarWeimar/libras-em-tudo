export type Landmark = { x: number; y: number; z: number }

export type Letter =
  | 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J' | 'K' | 'L' | 'M'
  | 'N' | 'O' | 'P' | 'Q' | 'R' | 'S' | 'T' | 'U' | 'V' | 'W' | 'X' | 'Y' | 'Z'

export type TrainingSample = {
  id: string
  label: Letter
  features: number[]
  createdAt: number
}

export type MotionTemplate = {
  encoding?: 'trajectory-v2'
  id: string
  label: Letter
  frames: number[][]
  createdAt: number
}

export type TrainingDataset = {
  version: 1
  samples: TrainingSample[]
  motions: MotionTemplate[]
}

export type Prediction = {
  label: Letter | null
  confidence: number
  source: 'personal' | 'starter' | 'motion' | 'none'
}

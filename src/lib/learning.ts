import type { Landmark, Letter, Prediction } from './types'

export type LetterLesson = {
  palm: string
  shape: string
  movement: string
  commonError: string
  path?: 'line' | 'hook' | 'cross' | 'zigzag' | 'none'
}

const STATIC = 'Mantenha a posição por um instante, sem deslocar a mão.'

const overrides: Partial<Record<Letter, Partial<LetterLesson>>> = {
  A: { shape: 'Feche os dedos e mantenha o polegar ao lado do indicador.', commonError: 'Não esconda o polegar dentro da mão.' },
  B: { shape: 'Deixe os quatro dedos unidos e estendidos; dobre o polegar sobre a palma.', commonError: 'Evite separar os dedos.' },
  C: { shape: 'Curve os dedos e o polegar formando a abertura de um C.', commonError: 'Não feche a abertura como na letra O.' },
  D: { shape: 'Una polegar e dedo médio; mantenha o indicador apontado para cima.', commonError: 'Mantenha o indicador reto e visível.' },
  F: { shape: 'Observe especialmente a posição do polegar em relação ao indicador na referência de Libras.', commonError: 'Confundir a posição do polegar em F e T. Confira com um instrutor.' },
  H: { shape: 'Estenda indicador e médio juntos, com os demais dedos recolhidos.', movement: 'Desloque os dois dedos horizontalmente.', commonError: 'Não gire o punho durante o deslocamento.', path: 'line' },
  I: { shape: 'Feche a mão e mantenha apenas o dedo mínimo estendido.', commonError: 'Mantenha o polegar recolhido.' },
  J: { shape: 'Comece como a letra I, com o dedo mínimo estendido.', movement: 'Desenhe um J no ar com a ponta do dedo mínimo.', commonError: 'Faça a curva final com clareza, sem mover o braço inteiro.', path: 'hook' },
  K: { shape: 'Posicione indicador e médio abertos, com o polegar entre eles.', movement: 'Faça um movimento curto e controlado com a mão.', commonError: 'Deixe os três dedos bem visíveis para a câmera.', path: 'line' },
  L: { shape: 'Forme um L com indicador para cima e polegar para o lado.', commonError: 'Abra bem o ângulo entre indicador e polegar.' },
  O: { shape: 'Encoste as pontas dos dedos no polegar, formando um O.', commonError: 'Não deixe abertura entre as pontas dos dedos.' },
  V: { shape: 'Estenda e separe indicador e médio; recolha os demais.', commonError: 'Separe claramente indicador e médio.' },
  W: { shape: 'Estenda indicador, médio e anelar; recolha mínimo e polegar.', commonError: 'Mantenha os três dedos separados e visíveis.' },
  X: { shape: 'Mantenha o indicador curvado e os demais dedos fechados.', movement: 'Faça um pequeno traço cruzado, sem sair do centro.', commonError: 'Evite um movimento amplo demais.', path: 'cross' },
  Y: { shape: 'Estenda polegar e dedo mínimo; recolha os três dedos centrais.', commonError: 'Abra bem o polegar e o mínimo.' },
  Z: { shape: 'Aponte o indicador e recolha os demais dedos.', movement: 'Desenhe um Z no ar com a ponta do indicador.', commonError: 'Marque os três segmentos do Z, sem arredondar.', path: 'zigzag' },
}

export const LESSONS = Object.fromEntries('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((value) => {
  const letter = value as Letter
  const custom = overrides[letter] ?? {}
  return [letter, {
    palm: 'Palma voltada para a câmera, punho visível e mão no centro.',
    shape: 'Observe a forma dos dedos e reproduza-a com a mão relaxada.',
    movement: STATIC,
    commonError: 'Evite esconder dedos e mantenha boa iluminação.',
    path: 'none',
    ...custom,
  }]
})) as Record<Letter, LetterLesson>

function angleDegrees(a: Landmark, b: Landmark) {
  return Math.atan2(a.y - b.y, a.x - b.x) * 180 / Math.PI
}

export function liveCoaching(points: Landmark[], target: Letter, prediction: Prediction): string {
  if (points.length !== 21) return 'Mostre a mão inteira para receber orientação.'
  if (points.some((p) => p.x < 0.03 || p.x > 0.97 || p.y < 0.03 || p.y > 0.97)) return 'Afaste a mão das bordas para manter todos os dedos visíveis.'
  if (prediction.label === target && prediction.confidence >= 0.62) return 'O classificador encontrou a letra selecionada. Confirme a execução com seu instrutor.'
  return prediction.label ? `Resposta experimental: ${prediction.label}. Compare com a referência antes de ajustar a mão.` : 'Ainda sem reconhecimento. Confira a referência e calibre esta letra na aba Ensinar.'
}


const WORDS = [
  'AMIGO', 'AMOR', 'AGORA', 'AJUDA', 'BOM', 'BOA', 'CASA', 'COMO', 'DIA', 'ESCOLA',
  'EU', 'FAMILIA', 'FELIZ', 'GOSTO', 'HOJE', 'LIBRAS', 'MAE', 'MUITO', 'NAO', 'NOME',
  'OBRIGADO', 'OLA', 'PAI', 'PESSOA', 'POR', 'PRECISO', 'QUERO', 'SIM', 'TUDO', 'VOCE',
]

export function wordSuggestions(text: string, limit = 3): string[] {
  const token = text.toUpperCase().split(/\s+/).at(-1) ?? ''
  if (token.length < 1) return []
  return WORDS.filter((word) => word.startsWith(token) && word !== token).slice(0, limit)
}

export function acceptSuggestion(text: string, suggestion: string): string {
  const start = Math.max(text.lastIndexOf(' ') + 1, 0)
  return `${text.slice(0, start)}${suggestion} `
}

import { useEffect, useState } from 'react'
import { Pause, Play, RotateCcw, FlipHorizontal } from 'lucide-react'
import type { Letter } from '../lib/types'

// Original vector illustrations. Coordinates describe finger joints, not classifier data.
type Point = [number, number]
type Finger = Point[]
const bases: Point[] = [[111, 157], [134, 148], [157, 153], [179, 166]]
const extended: Finger[] = [
  [[109, 119], [108, 86], [108, 66]],
  [[134, 106], [134, 70], [134, 49]],
  [[158, 113], [158, 81], [157, 64]],
  [[181, 136], [184, 109], [185, 93]],
]
const folded: Finger[] = bases.map(([x, y]) => [[x, y - 19], [x + 1, y + 6], [x - 2, y + 22]])
const thumb: Finger = [[100, 209], [90, 181], [99, 163], [116, 158]]
const masks: Record<Letter, string> = {
  A:'0000', B:'1111', C:'cccc', D:'1000', E:'eeee', F:'0111', G:'1000',
  H:'1100', I:'0001', J:'0001', K:'1100', L:'1000', M:'0000', N:'0000',
  O:'oooo', P:'1100', Q:'1000', R:'1100', S:'0000', T:'0111', U:'1100',
  V:'1100', W:'1110', X:'h000', Y:'0001', Z:'1000',
}
const dynamic = new Set<Letter>(['H', 'J', 'K', 'X', 'Z'])

function configuration(letter: Letter): { fingers: Finger[]; thumb: Finger; rotation: number } {
  const fingers = bases.map(([x, y], index): Finger => {
    const state = masks[letter][index]
    if (state === '1') return [bases[index], ...extended[index]]
    if (state === 'c') return [[x, y], [x - 10, y - 40], [x - 37, y - 49], [x - 52, y - 29]]
    if (state === 'o') return [[x, y], [x - 12, y - 42], [x - 46, y - 30], [94, 153]]
    if (state === 'e') return [[x, y], [x, y - 21], [x - 8, y - 8], [x - 8, y + 13]]
    if (state === 'h') return [[x, y], [x - 2, y - 38], [x - 13, y - 58], [x - 26, y - 42]]
    return [bases[index], ...folded[index]]
  })
  let t: Finger = thumb.map((p) => [...p])
  if ('ALY'.includes(letter)) t = [[100,209], [88,181], [78,150], [78,130]]
  if ('LY'.includes(letter)) t = [[100,209], [79,187], [59,174], [42,166]]
  if (letter === 'B') t = [[100,209], [108,191], [137,184], [159,178]]
  if ('CO'.includes(letter)) t = [[100,209], [74,198], [70,174], [94,153]]
  if ('KPH'.includes(letter)) t = [[100,209], [104,171], [123,144], [130,119]]
  if ('FT'.includes(letter)) {
    fingers[0] = [[111,157], [109,131], [92,145], [103,167]]
    t = letter === 'F' ? [[100,209], [87,180], [83,152], [86,131]] : [[100,209], [107,183], [113,160], [103,150]]
  }
  if (letter === 'D') t = [[100,209], [91,186], [115,165], [134,164]]
  if ('SU'.includes(letter)) t = [[100,209], [114,187], [132,177], [148,170]]
  if ('MN'.includes(letter)) t = [[100,209], [119,193], [letter === 'M' ? 170 : 148,183], [letter === 'M' ? 171 : 149,169]]
  if ('VWK'.includes(letter)) {
    fingers[0] = [[111,157], [102,118], [93,85], [88,65]]
    fingers[1] = [[134,148], [142,106], [149,73], [153,53]]
    if (letter === 'W') fingers[2] = [[157,153], [168,115], [177,88], [181,70]]
  }
  if (letter === 'R') {
    fingers[0] = [[111,157], [116,116], [137,86], [142,68]]
    fingers[1] = [[134,148], [131,111], [118,86], [113,69]]
  }
  return { fingers, thumb: t, rotation: letter === 'P' ? 105 : letter === 'Q' ? 165 : letter === 'G' ? -15 : 0 }
}

function path(points: Finger) {
  return `M ${points.map(([x,y]) => `${x},${y}`).join(' L ')}`
}

export function LetterAnimation({ letter }: { letter: Letter }) {
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [phase, setPhase] = useState(0)
  const [slow, setSlow] = useState(false)
  const [mirrored, setMirrored] = useState(false)
  const pose = configuration(letter)
  useEffect(() => { setPhase(0) }, [letter])
  useEffect(() => {
    if (!playing) return
    let request = 0
    let last = 0
    const tick = (now: number) => {
      if (last) setPhase((value) => (value + Math.min(now - last, 80) / (slow ? 7000 : 3500)) % 1)
      last = now
      request = requestAnimationFrame(tick)
    }
    request = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(request)
  }, [playing, slow, letter])
  const progress = Math.max(0, Math.min(1, (phase - .2) / .55))
  let dx = 0, dy = 0, rotation = pose.rotation
  if (letter === 'Z') {
    const p = progress * 3
    dx = p < 1 ? -30 + p * 60 : p < 2 ? 30 - (p - 1) * 60 : -30 + (p - 2) * 60
    dy = p < 1 ? -15 : p < 2 ? -15 + (p - 1) * 40 : 25
  }
  if (letter === 'J') { rotation += progress * 65; dy = Math.sin(progress * Math.PI) * 18 }
  if (letter === 'H') rotation += Math.sin(progress * Math.PI) * 65
  if (letter === 'K') dy = -progress * 38
  if (letter === 'X') { dx = progress * -22; rotation += progress * -18 }
  const hand = [...pose.fingers, pose.thumb]
  return <div className="letter-demo">
    <div className="demo-stage">
      <span className="demo-letter" aria-hidden="true">{letter}</span>
      <span className="demo-kind">{dynamic.has(letter) ? 'ACOMPANHE O MOVIMENTO' : 'OBSERVE OS DEDOS'}</span>
      <svg viewBox="0 0 280 300" role="img" aria-label={`Ilustração da mão para a letra ${letter}${dynamic.has(letter) ? ', com movimento' : ''}`}>
        <defs><linearGradient id="hand-fill" x2=".9" y2="1"><stop stopColor="#f8d8ad"/><stop offset="1" stopColor="#c58d60"/></linearGradient></defs>
        <g transform={mirrored ? 'translate(280 0) scale(-1 1)' : undefined}>
          <g transform={`translate(${dx} ${dy}) rotate(${rotation} 140 190)`}>
            <path d="M108 280 L106 236 Q82 218 93 179 L104 153 Q145 132 183 166 L190 208 Q188 230 168 244 L170 280" fill="url(#hand-fill)" stroke="#805c40" strokeWidth="2"/>
            {hand.map((points, index) => <g key={index}>
              <path d={path(points)} fill="none" stroke="#805c40" strokeWidth={index === 4 ? 22 : 20} strokeLinecap="round" strokeLinejoin="round"/>
              <path d={path(points)} fill="none" stroke={index === 4 ? '#ecc399' : '#f2cfaa'} strokeWidth={index === 4 ? 18 : 16} strokeLinecap="round" strokeLinejoin="round"/>
              <circle cx={points.at(-1)![0]} cy={points.at(-1)![1]} r="3" fill="var(--brand-primary)"/>
            </g>)}
            <path d="M112 210 Q132 196 162 206 M117 225 Q143 219 168 218" fill="none" stroke="#b98560" strokeWidth="1.5"/>
          </g>
        </g>
      </svg>
      <span className="demo-caption">{dynamic.has(letter) ? progress === 0 ? 'Posição inicial' : progress === 1 ? 'Posição final' : 'Faça o movimento' : 'Mantenha esta configuração'}</span>
    </div>
    <div className="demo-controls">
      <button onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pausar demonstração' : 'Reproduzir demonstração'}>{playing ? <Pause size={16}/> : <Play size={16}/>}</button>
      <button onClick={() => setPhase(0)} aria-label="Reiniciar demonstração"><RotateCcw size={16}/></button>
      <button onClick={() => setSlow(!slow)} aria-pressed={slow} aria-label="Câmera lenta">{slow ? '0,5×' : '1×'}</button>
      <button onClick={() => setMirrored(!mirrored)} aria-pressed={mirrored}><FlipHorizontal size={16}/>Espelhar</button>
    </div>
    <input className="demo-timeline" aria-label="Etapa da demonstração" type="range" min="0" max="100" value={Math.round(phase * 100)} onChange={(event) => { setPlaying(false); setPhase(Number(event.target.value) / 100) }}/>
    <small className="demo-note">Ilustração simplificada • confira detalhes com um instrutor de Libras.</small>
    <a className="demo-reference" href="https://www.libras.com.br/alfabeto-manual" target="_blank" rel="noreferrer">Ver referências e videoaulas de Libras ↗</a>
  </div>
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen, Camera, CameraOff, Check, ChevronRight, CircleHelp, Download, Eraser, Hand,
  Info, Keyboard, Lightbulb, MoveRight, Play, RotateCcw, Save, Settings2, Sparkles,
  Target, Trash2, Type, Upload, Video, Volume2, VolumeX, X,
} from 'lucide-react'
import { useHandTracking, type HandFrame } from './hooks/useHandTracking'
import { LetterAnimation } from './components/LetterAnimation'
import { ProductGuide } from './components/ProductGuide'
import { PilotPanel } from './components/PilotPanel'
import { useLocalTranslator } from './hooks/useLocalTranslator'
import { SPEECH_LANGUAGES, useSpeechSynthesis, type SpeechLanguage } from './hooks/useSpeechSynthesis'
import {
  ALPHABET, DYNAMIC_LETTERS, choosePrediction, motionPrediction, personalPrediction,
  starterPrediction,
} from './lib/classifier'
import { motionEnergy, motionLandmarks, normalizeLandmarks, resampleSequence } from './lib/features'
import {
  applyGestureTypingKey, DEFAULT_TYPING_DWELL_MS, gestureKeyLabel, resolveGestureTypingKey,
  TYPING_RELEASE_MS, type GestureTypingKey,
} from './lib/gestureTyping'
import { acceptSuggestion, LESSONS, liveCoaching, wordSuggestions } from './lib/learning'
import { clearDataset, EMPTY_DATASET, loadDataset, MAX_IMPORT_BYTES, parseDataset, readPreference, saveDataset, writePreference } from './lib/storage'
import type { Letter, Prediction, TrainingDataset } from './lib/types'

type Mode = 'recognize' | 'typing' | 'learn' | 'practice' | 'train' | 'pilot'
type CaptureState = { label: Letter; kind: 'static' | 'motion'; frames: number[][]; startedAt: number; lastAt: number }
type TypingControl = { candidate: GestureTypingKey; since: number; locked: GestureTypingKey; releaseSince: number | null }

const SOURCE_LABEL: Record<Prediction['source'], string> = {
  personal: 'base pessoal', starter: 'heurística experimental', motion: 'movimento calibrado', none: 'aguardando',
}

function App() {
  const [mode, setMode] = useState<Mode>('recognize')
  const [dataset, setDataset] = useState<TrainingDataset>(() => loadDataset())
  const datasetRef = useRef(dataset)
  const [prediction, setPrediction] = useState<Prediction>({ label: null, confidence: 0, source: 'none' })
  const [handVisible, setHandVisible] = useState(false)
  const [text, setText] = useState('')
  const [typingText, setTypingText] = useState('')
  const [typingPaused, setTypingPaused] = useState(false)
  const [previousText, setPreviousText] = useState<string | null>(null)
  const [storageWarning, setStorageWarning] = useState(false)
  const [practiceCompleted, setPracticeCompleted] = useState(false)
  const practiceCompletedRef = useRef(false)
  const [speechBusy, setSpeechBusy] = useState(false)
  const speechBusyRef = useRef(false)
  const speechRequestRef = useRef(0)
  const typingTextRef = useRef(typingText)
  const [speechLanguage, setSpeechLanguage] = useState<SpeechLanguage>('pt-BR')
  const [allowOnlineServices, setAllowOnlineServices] = useState(false)
  const speech = useSpeechSynthesis(speechLanguage, allowOnlineServices)
  const translator = useLocalTranslator(speechLanguage, allowOnlineServices)
  const [translatedText, setTranslatedText] = useState('')
  const [typingKey, setTypingKey] = useState<GestureTypingKey>(null)
  const [typingProgress, setTypingProgress] = useState(0)
  const [typingLastAction, setTypingLastAction] = useState('Aguardando sua mão')
  const [typingDwellMs, setTypingDwellMs] = useState(() => {
    const saved = Number(readPreference('libras-em-tudo:dwell-ms', '1100'))
    return saved >= 700 && saved <= 2000 ? saved : DEFAULT_TYPING_DWELL_MS
  })
  const typingDwellRef = useRef(typingDwellMs)
  const typingControlRef = useRef<TypingControl>({ candidate: null, since: 0, locked: null, releaseSince: null })
  const [selectedLetter, setSelectedLetter] = useState<Letter>('A')
  const [learningFeedback, setLearningFeedback] = useState('Ative a câmera e mostre a letra para receber orientação.')
  const [capture, setCapture] = useState<CaptureState | null>(null)
  const captureRef = useRef<CaptureState | null>(null)
  const [captureProgress, setCaptureProgress] = useState(0)
  const [notice, setNotice] = useState<string | null>(null)
  const [practiceHits, setPracticeHits] = useState(0)
  const [practiceTarget, setPracticeTarget] = useState<Letter>('B')
  const recentFramesRef = useRef<number[][]>([])
  const predictionHistoryRef = useRef<Prediction[]>([])
  const lastMotionAtRef = useRef(0)
  const lastMotionPrediction = useRef<Prediction>({ label: null, confidence: 0, source: 'none' })
  const importRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    datasetRef.current = dataset
    setStorageWarning(!saveDataset(dataset))
  }, [dataset])

  useEffect(() => { typingTextRef.current = typingText }, [typingText])

  useEffect(() => {
    typingDwellRef.current = typingDwellMs
    writePreference('libras-em-tudo:dwell-ms', String(typingDwellMs))
  }, [typingDwellMs])

  useEffect(() => { setTranslatedText('') }, [speechLanguage, typingText])

  useEffect(() => {
    speechRequestRef.current += 1
    speechBusyRef.current = false
    setSpeechBusy(false)
    speech.stop()
  }, [speechLanguage, allowOnlineServices, mode, typingText, speech.stop])

  const translateAndSpeak = useCallback(async () => {
    if (speechBusyRef.current) return
    const sourceText = typingTextRef.current.trim()
    if (!sourceText) {
      setTypingLastAction('Digite algo antes de falar')
      return
    }
    const request = ++speechRequestRef.current
    speechBusyRef.current = true
    setSpeechBusy(true)
    try {
      setTypingLastAction(speechLanguage === 'pt-BR' ? 'Preparando a voz…' : 'Traduzindo o texto…')
      const result = translatedText || await translator.translate(sourceText)
      if (request !== speechRequestRef.current) return
      setTranslatedText(result)
      const spoken = speechLanguage !== 'pt-BR' && allowOnlineServices
        ? await speech.speakOnline(result)
        : speech.speak(result)
      if (request === speechRequestRef.current) setTypingLastAction(spoken ? 'Leitura solicitada' : 'Texto pronto — clique em Ouvir tradução ou confira as vozes disponíveis')
    } catch (reason) {
      if (request === speechRequestRef.current) setTypingLastAction(reason instanceof Error ? reason.message : 'Não foi possível traduzir neste navegador')
    } finally {
      if (request === speechRequestRef.current) { speechBusyRef.current = false; setSpeechBusy(false) }
    }
  }, [allowOnlineServices, speech, speechLanguage, translator, translatedText])

  useEffect(() => {
    typingControlRef.current = { candidate: null, since: 0, locked: null, releaseSince: null }
    setTypingKey(null)
    setTypingProgress(0)
    recentFramesRef.current = []
    predictionHistoryRef.current = []
  }, [mode, typingPaused, typingDwellMs])

  const cancelCapture = useCallback(() => {
    captureRef.current = null
    setCapture(null)
    setCaptureProgress(0)
  }, [])

  useEffect(() => { cancelCapture() }, [mode, selectedLetter, cancelCapture])

  const finishCapture = useCallback((current: CaptureState) => {
    if (current.kind === 'motion') {
      if (current.frames.length < 12 || motionEnergy(current.frames) < 0.009) {
        setNotice('Sequência curta ou sem movimento suficiente. Execute o gesto completo novamente.')
      } else {
        setDataset((previous) => ({
          ...previous,
          motions: [...previous.motions, {
            id: crypto.randomUUID(), label: current.label, encoding: 'trajectory-v2',
            frames: resampleSequence(current.frames, 32), createdAt: Date.now(),
          }],
        }))
        setNotice(`Movimento da letra ${current.label} salvo.`)
      }
    } else {
      const spaced = current.frames.filter((_, index) => index % 2 === 0)
      setDataset((previous) => ({
        ...previous,
        samples: [...previous.samples, ...spaced.map((features) => ({
          id: crypto.randomUUID(), label: current.label, features, createdAt: Date.now(),
        }))],
      }))
      setNotice(`${spaced.length} exemplos da letra ${current.label} salvos.`)
    }
    captureRef.current = null
    setCapture(null)
    setCaptureProgress(0)
  }, [])

  const onHandFrame = useCallback((frame: HandFrame | null) => {
    setHandVisible(Boolean(frame))
    if (!frame) {
      if (captureRef.current) { cancelCapture(); setNotice('Gravação cancelada: mantenha a mão inteira visível e tente novamente.') }
      setLearningFeedback('Mostre a mão inteira para receber orientação.')
      setPrediction({ label: null, confidence: 0, source: 'none' })
      recentFramesRef.current = []
      predictionHistoryRef.current = []
      lastMotionPrediction.current = { label: null, confidence: 0, source: 'none' }
      if (mode === 'typing') {
        const now = performance.now()
        const control = typingControlRef.current
        if (control.releaseSince === null) control.releaseSince = now
        if (now - control.releaseSince >= TYPING_RELEASE_MS) {
          control.locked = null
          setTypingLastAction('Pronto para repetir a letra')
        }
        control.candidate = null
        setTypingKey(null)
        setTypingProgress(0)
      }
      return
    }

    const features = normalizeLandmarks(frame.landmarks, frame.handedness)
    if (!features.length) return
    const motionFeatures = motionLandmarks(frame.landmarks, frame.handedness)
    if (!recentFramesRef.current.length || frame.timestamp - lastMotionAtRef.current >= 65) {
      recentFramesRef.current = [...recentFramesRef.current.slice(-36), motionFeatures]
      lastMotionAtRef.current = frame.timestamp
      lastMotionPrediction.current = motionPrediction(recentFramesRef.current, datasetRef.current.motions)
    }

    const activeCapture = captureRef.current
    if (activeCapture && frame.timestamp - activeCapture.lastAt >= 65) {
      activeCapture.frames.push(activeCapture.kind === 'motion' ? motionFeatures : features)
      activeCapture.lastAt = frame.timestamp
      const duration = activeCapture.kind === 'motion' ? 2400 : 1600
      const elapsed = frame.timestamp - activeCapture.startedAt
      setCaptureProgress(Math.min(100, elapsed / duration * 100))
      if (elapsed >= duration) finishCapture(activeCapture)
      else setCapture({ ...activeCapture })
      return
    }

    if (activeCapture) return

    const personal = personalPrediction(features, datasetRef.current.samples)
    const starter = starterPrediction(frame.landmarks)
    const motion = lastMotionPrediction.current
    const raw = motion.label ? motion : choosePrediction(personal, starter)
    predictionHistoryRef.current = [...predictionHistoryRef.current.slice(-6), raw]
    const valid = predictionHistoryRef.current.filter((item) => item.label === raw.label && item.label)
    const smoothed = valid.length >= 4 ? {
      ...raw,
      confidence: valid.reduce((sum, item) => sum + item.confidence, 0) / valid.length,
    } : { label: null, confidence: 0, source: 'none' } as Prediction
    setPrediction(smoothed)

    if (mode === 'learn') setLearningFeedback(liveCoaching(frame.landmarks, selectedLetter, smoothed))

    if (mode === 'typing' && !typingPaused) {
      const now = frame.timestamp
      const displayWristX = 1 - frame.landmarks[0].x
      const displayWristY = frame.landmarks[0].y
      const key = resolveGestureTypingKey(displayWristX, displayWristY, smoothed)
      const control = typingControlRef.current
      control.releaseSince = null
      setTypingKey(key)

      if (smoothed.source === 'motion' && key === smoothed.label && key && control.locked !== key) {
        setPreviousText(typingTextRef.current)
        setTypingText((current) => applyGestureTypingKey(current, key).slice(0, 2000))
        setTypingLastAction(`Movimento ${key} registrado. Retire a mão antes de repetir.`)
        control.locked = key
        control.candidate = null
        setTypingProgress(100)
        return
      }

      if (!key || key === control.locked) {
        control.candidate = null
        setTypingProgress(key === control.locked ? 100 : 0)
      } else if (control.candidate !== key) {
        control.candidate = key
        control.since = now
        setTypingProgress(0)
      } else {
        const progress = Math.min(100, (now - control.since) / typingDwellRef.current * 100)
        setTypingProgress(progress)
        if (progress >= 100) {
          if (key === 'speak') {
            void translateAndSpeak()
          } else {
            setPreviousText(typingTextRef.current)
            setTypingText((current) => applyGestureTypingKey(current, key).slice(0, 2000))
            setTypingLastAction(`${gestureKeyLabel(key)} registrado`)
          }
          control.locked = key
          control.candidate = null
        }
      }
    }

    if (mode === 'practice' && smoothed.label === practiceTarget && smoothed.confidence >= 0.62) {
      if (!practiceCompletedRef.current) {
        practiceCompletedRef.current = true
        setPracticeCompleted(true)
        setPracticeHits((hits) => hits + 1)
      }
    }
  }, [cancelCapture, finishCapture, mode, practiceTarget, selectedLetter, translateAndSpeak, typingPaused])

  const camera = useHandTracking(onHandFrame)

  const beginCapture = () => {
    if (dataset.samples.length >= 9900 || dataset.motions.length >= 200) { setNotice('Limite da base atingido. Exporte uma cópia e remova exemplos antes de continuar.'); return }
    if (camera.status !== 'running') {
      setNotice('Ative a câmera antes de gravar.')
      return
    }
    const kind = DYNAMIC_LETTERS.has(selectedLetter) ? 'motion' : 'static'
    const next = { label: selectedLetter, kind, frames: [], startedAt: performance.now(), lastAt: 0 } as CaptureState
    captureRef.current = next
    setCapture(next)
    setCaptureProgress(0)
    setNotice(null)
  }

  const letterCounts = useMemo(() => Object.fromEntries(ALPHABET.map((letter) => [
    letter,
    DYNAMIC_LETTERS.has(letter)
      ? dataset.motions.filter((sample) => sample.label === letter && sample.encoding === 'trajectory-v2').length
      : dataset.samples.filter((sample) => sample.label === letter).length,
  ])) as Record<Letter, number>, [dataset])

  const trainedLetters = ALPHABET.filter((letter) => letterCounts[letter] > 0).length
  const suggestions = useMemo(() => wordSuggestions(typingText), [typingText])
  const lesson = LESSONS[selectedLetter]

  const removeLetterData = (letter: Letter) => {
    setDataset((previous) => ({
      ...previous,
      samples: previous.samples.filter((sample) => sample.label !== letter),
      motions: previous.motions.filter((sample) => sample.label !== letter),
    }))
    setNotice(`Treinamento da letra ${letter} removido.`)
  }

  const exportData = () => {
    const blob = new Blob([JSON.stringify(dataset, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `libras-em-tudo-treinamento-${new Date().toISOString().slice(0, 10)}.json`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const importData = async (file: File) => {
    try {
      if (file.size > MAX_IMPORT_BYTES) throw new Error('O arquivo excede o limite de 8 MB.')
      const imported = parseDataset(await file.text())
      if ((dataset.samples.length || dataset.motions.length) && !window.confirm('Substituir a calibração atual? Exporte antes se quiser guardar uma cópia.')) return
      setDataset(imported)
      setNotice(`Base importada: ${imported.samples.length} poses e ${imported.motions.length} movimentos.`)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Não foi possível importar o arquivo.')
    } finally { if (importRef.current) importRef.current.value = '' }
  }

  const randomTarget = () => {
    const available = ALPHABET.filter((letter) => letterCounts[letter] > 0 || ['B', 'I', 'L', 'O', 'V', 'W', 'Y'].includes(letter))
    const alternatives = available.filter((l) => l !== practiceTarget)
    const next = alternatives[Math.floor(Math.random() * alternatives.length)] ?? available[0] ?? 'B'
    practiceCompletedRef.current = false
    setPracticeCompleted(false)
    setPracticeTarget(next)
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#top">Pular para o conteúdo</a>
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Libras em Tudo — início">
          <span className="brand-mark"><Hand size={32} /></span>
          <span><strong>Libras<br />em Tudo<span className="brand-period">.</span></strong><small>Um gesto, muitas possibilidades.</small></span>
        </a>
        <nav className="main-nav" aria-label="Navegação principal">
          {([
            ['recognize', 'Reconhecer', 'Veja sua letra'], ['typing', 'Digitar', 'Construa uma mensagem'],
            ['learn', 'Aprender', 'Explore o alfabeto'], ['practice', 'Praticar', 'Uma letra por vez'],
            ['train', 'Ensinar', 'Calibre sua mão'], ['pilot', 'Piloto', 'Acompanhe os resultados'],
          ] as const).map(([id, label, description], index) => <button key={id} className={mode === id ? 'active' : ''} aria-current={mode === id ? 'page' : undefined} onClick={() => setMode(id)}><span className="nav-number">0{index + 1}</span><span><strong>{label}</strong><small>{description}</small></span></button>)}
        </nav>
        <div className="sidebar-note"><span>FEITO PARA PRATICAR</span><p>As mãos abrem<br />novas conversas.</p><div aria-hidden="true">A<span> B </span>C</div></div>
        <div className={`camera-pill ${camera.status}`}><span /> {camera.status === 'running' ? 'Câmera ativa' : 'Câmera desligada'}</div>
      </header>

      <main id="top">
        {storageWarning && <p role="alert" className="storage-warning">Não foi possível salvar no navegador. Exporte a calibração antes de fechar esta página.</p>}
        <section className="intro-row">
          <div>
            <span className="eyebrow">CADERNO DE DATILOLOGIA <span className="eyebrow-divider">/</span> {mode === 'recognize' ? '01 · RECONHECER' : mode === 'typing' ? '02 · DIGITAR' : mode === 'learn' ? '03 · APRENDER' : mode === 'practice' ? '04 · PRATICAR' : mode === 'train' ? '05 · ENSINAR' : '06 · PILOTO'}</span>
            <h1>{mode === 'recognize' ? 'Sua mão vira texto.' : mode === 'typing' ? 'Digite sem tocar no teclado.' : mode === 'learn' ? 'Aprenda letra por letra.' : mode === 'practice' ? 'Treine uma letra por vez.' : mode === 'pilot' ? 'Teste, registre e evolua.' : 'Ensine o seu jeito de sinalizar.'}</h1>
            <p>{mode === 'train' ? 'Grave exemplos com pequenas variações de ângulo e distância. Tudo permanece neste navegador.' : mode === 'typing' ? `Mantenha a letra por ${(typingDwellMs / 1000).toFixed(1).replace('.', ',')} s; use as laterais da câmera para espaço e apagar.` : mode === 'learn' ? 'Selecione uma letra, observe a orientação e pratique com feedback da câmera.' : 'Posicione uma mão diante da câmera, com boa iluminação e o punho visível.'}</p>
          </div>
          <div className="privacy-note"><span className="privacy-icon"><Check size={16} /></span><div><strong>Sua câmera, seu espaço.</strong><small>O vídeo fica no dispositivo.</small></div></div>
        </section>

        <section className={`workspace ${mode === 'pilot' ? 'pilot-workspace' : ''}`}>
          <div className="camera-panel">
            <div className="panel-bar">
              <div><span className={`live-dot ${camera.status === 'running' ? 'on' : ''}`} /> CÂMERA AO VIVO</div>
              <span>{camera.status === 'running' ? `${camera.fps} FPS` : 'OFFLINE'}</span>
            </div>
            <div className="camera-stage">
              <video ref={camera.videoRef} className="source-video" playsInline muted />
              <canvas ref={camera.canvasRef} aria-label="Imagem da webcam com pontos da mão" />
              {camera.status !== 'running' && (
                <div className="camera-empty">
                  <span className="camera-orbit"><Camera size={36} /></span>
                  <h2>{camera.status === 'loading' ? 'Preparando o reconhecimento…' : 'Ative sua câmera'}</h2>
                  <p role={camera.errorMessage ? 'alert' : undefined}>{camera.errorMessage ?? 'A imagem é processada localmente e não é gravada. Ao sair desta aba, a câmera será desligada.'}</p>
                  <button className="primary-button" onClick={camera.start} disabled={camera.status === 'loading'}><Play size={17} fill="currentColor" /> Ativar câmera</button>
                </div>
              )}
              {camera.status === 'running' && !handVisible && <div className="hand-hint"><Hand size={20} /> Mostre uma mão inteira</div>}
              {camera.status === 'running' && mode === 'typing' && (
                <div className="typing-zones" aria-hidden="true">
                  <div className={`typing-zone delete-zone ${typingKey === 'backspace' ? 'active' : ''}`}><span>APAGAR</span></div>
                  <div className="typing-center-guide"><span>MANTENHA A LETRA AQUI</span><div className={`speak-zone ${typingKey === 'speak' ? 'active' : ''}`}><Volume2 size={15} /> FALAR</div></div>
                  <div className={`typing-zone space-zone ${typingKey === 'space' ? 'active' : ''}`}><span>ESPAÇO</span></div>
                </div>
              )}
              {capture && (
                <div className="capture-overlay">
                  <div className="count-ring" style={{ '--progress': `${captureProgress * 3.6}deg` } as React.CSSProperties}><span>{capture.label}</span></div>
                  <strong>{capture.kind === 'motion' ? 'Faça o movimento agora' : 'Mantenha a pose e varie levemente'}</strong>
                  <button onClick={cancelCapture}>Cancelar gravação</button>
                </div>
              )}
              {camera.status === 'running' && <button className="stop-camera" onClick={camera.stop} title="Desligar câmera"><CameraOff size={18} /></button>}
            </div>
            <div className="camera-footer"><Info size={16} /><span>Mantenha a mão a aproximadamente 60 cm da câmera e evite fundos muito carregados.</span></div>
          </div>

          {mode === 'recognize' && (
            <aside className="result-panel">
              <div className="panel-heading"><span>RESULTADO</span><span className={`model-badge ${prediction.source}`}>{SOURCE_LABEL[prediction.source]}</span></div>
              <div className={`letter-result ${prediction.label ? 'found' : ''}`}>
                <small>LETRA IDENTIFICADA</small>
                <strong>{prediction.label ?? '—'}</strong>
                <div className="confidence"><span><i style={{ width: `${prediction.confidence * 100}%` }} /></span><em>{Math.round(prediction.confidence * 100)}/100 semelhança</em></div>
                <p className="small-note">Pontuação experimental; não é uma taxa de acerto medida.</p>
              </div>
              <button className="add-button" disabled={!prediction.label || prediction.confidence < 0.55} onClick={() => prediction.label && setText((value) => value + prediction.label)}><Keyboard size={18} /> Adicionar letra</button>
              <div className="text-builder">
                <div><span>TEXTO FORMADO</span><button onClick={() => setText('')} title="Limpar texto"><Eraser size={16} /></button></div>
                <div className="text-output">{text || <span>Suas letras aparecerão aqui…</span>}</div>
                <div className="text-actions"><button onClick={() => setText((value) => value + ' ')}>Espaço</button><button onClick={() => setText((value) => value.slice(0, -1))}>Apagar</button></div>
              </div>
              <div className="tip-card"><CircleHelp size={18} /><p><strong>Ainda não reconheceu?</strong><br />Ensine essa letra na área de calibração para adaptar o sistema à sua mão.</p><button aria-label="Abrir calibração" onClick={() => setMode('train')}><ChevronRight size={18} /></button></div>
            </aside>
          )}

          {mode === 'typing' && (
            <aside className="result-panel typing-panel">
              <div className="panel-heading"><span>TECLADO GESTUAL</span><button onClick={() => setTypingPaused(!typingPaused)} aria-pressed={typingPaused}>{typingPaused ? 'Retomar gestos' : 'Pausar gestos'}</button></div>
              <div className="typing-candidate">
                <small>GESTO ATUAL</small>
                <strong>{typingKey && !['space', 'backspace', 'speak'].includes(typingKey) ? typingKey : typingKey === 'space' ? '␠' : typingKey === 'backspace' ? '⌫' : typingKey === 'speak' ? '◖)' : '—'}</strong>
                <span>{gestureKeyLabel(typingKey)}</span>
                <div className="dwell-track"><i style={{ width: `${typingProgress}%` }} /></div>
                <em>{typingProgress >= 100 ? 'Registrado — mude o gesto' : typingKey ? 'Mantenha…' : 'Mostre uma letra no centro'}</em>
              </div>
              <div className="gesture-document">
                <div><span>TEXTO EM PORTUGUÊS</span><button onClick={() => { setPreviousText(typingText); setTypingText('') }} title="Limpar texto"><Eraser size={16} /></button></div>
                <textarea aria-label="Texto em português" value={typingText} maxLength={2000} placeholder="O texto aparecerá aqui. Você também pode editar." onFocus={() => setTypingPaused(true)} onChange={(event) => { setPreviousText(typingText); setTypingText(event.target.value) }} />
                <small aria-live="polite">{typingPaused ? 'Gestos pausados — edite e clique em Retomar gestos.' : typingLastAction}</small>
              </div>
              <div className="document-actions"><button disabled={previousText === null} onClick={() => { setTypingText(previousText ?? ''); setPreviousText(null) }}>Desfazer</button><button disabled={!typingText} onClick={async () => { try { await navigator.clipboard.writeText(typingText); setNotice('Texto copiado.') } catch { setNotice('Não foi possível copiar. Selecione o texto e use Ctrl+C.') } }}>Copiar</button><span>{typingText.length}/2000</span></div>
              <div className="typing-settings">
                <label htmlFor="dwell-time"><span>TEMPO DE PERMANÊNCIA</span><strong>{(typingDwellMs / 1000).toFixed(1).replace('.', ',')} s</strong></label>
                <input id="dwell-time" type="range" min="700" max="2000" step="100" value={typingDwellMs} onChange={(event) => setTypingDwellMs(Number(event.target.value))} />
                <div><span>0,7 s • rápido</span><span>2,0 s • preciso</span></div>
              </div>
              {suggestions.length > 0 && <div className="word-suggestions"><span>SUGESTÕES</span><div>{suggestions.map((suggestion) => <button key={suggestion} onClick={() => { setPreviousText(typingText); setTypingText((current) => acceptSuggestion(current, suggestion).slice(0, 2000)); setTypingLastAction(`${suggestion} completada`) }}>{suggestion}<MoveRight size={13} /></button>)}</div></div>}
              {speechLanguage !== 'pt-BR' && (
                <div className="translation-output">
                  <span>TRADUÇÃO • {SPEECH_LANGUAGES.find((item) => item.value === speechLanguage)?.label.toUpperCase()}</span>
                  <p>{translatedText || (translator.status === 'translating' ? 'Traduzindo…' : 'A tradução aparecerá aqui antes da leitura.')}</p>
                  {translator.status === 'downloading' && <div><i style={{ width: `${translator.progress}%` }} /><small>Baixando tradução local: {translator.progress}%</small></div>}
                </div>
              )}
              <div className="speech-controls">
                <label><span>TRADUZIR E FALAR EM</span><select value={speechLanguage} onChange={(event) => setSpeechLanguage(event.target.value as SpeechLanguage)}>{SPEECH_LANGUAGES.map((language) => <option key={language.value} value={language.value}>{language.label}</option>)}</select></label>
                <button className={speech.speaking ? 'speaking' : ''} disabled={!typingText.trim() || (speechBusy && !speech.speaking)} onClick={() => speech.speaking ? speech.stop() : void translateAndSpeak()}>{speech.speaking ? <VolumeX size={17} /> : <Volume2 size={17} />}{speech.speaking ? 'Parar' : speechBusy ? 'Preparando…' : speechLanguage === 'pt-BR' ? 'Falar texto' : translatedText ? 'Ouvir tradução' : 'Traduzir e falar'}</button>
                <small className={speech.voiceAvailable ? 'voice-ok' : 'voice-missing'}>{speech.voiceAvailable ? `${speech.voiceIsLocal ? 'Voz local' : 'Voz online'}: ${speech.voiceName}` : speech.supported ? 'Nenhuma voz deste idioma está instalada.' : 'Síntese de voz não disponível neste navegador.'}{translator.source ? ` • Tradução ${translator.source === 'local' ? 'local' : 'online'}` : ''}</small>
                {speechLanguage !== 'pt-BR' && <label className="online-voice-option"><input type="checkbox" checked={allowOnlineServices} onChange={(event) => setAllowOnlineServices(event.target.checked)} /><span>Permitir tradução pelo Google e voz online. Somente o texto digitado poderá ser enviado; câmera e pontos da mão permanecem locais.</span></label>}
                {speechLanguage !== 'pt-BR' && translator.status === 'unavailable' && !allowOnlineServices && <small className="translation-error">Tradução local indisponível. Ative a opção online acima.</small>}
                {translator.error && translator.status === 'error' && <small className="translation-error">{translator.error}</small>}
              </div>
              <div className="gesture-commands">
                <div><kbd>←</kbd><span><strong>Mão à esquerda</strong>Apagar</span></div>
                <div><kbd>→</kbd><span><strong>Mão à direita</strong>Espaço</span></div>
                <div className="speak-command"><kbd><Volume2 size={14} /></kbd><span><strong>Mão para baixo</strong>Falar o texto</span></div>
              </div>
              <div className="tip-card"><CircleHelp size={18} /><p><strong>Para repetir uma letra</strong><br />Retire a mão por meio segundo e faça o sinal novamente.</p></div>
            </aside>
          )}

          {mode === 'learn' && (
            <aside className="result-panel learn-panel">
              <div className="panel-heading"><span>GUIA DO ALFABETO</span><span className={`model-badge ${DYNAMIC_LETTERS.has(selectedLetter) ? 'motion' : 'personal'}`}>{DYNAMIC_LETTERS.has(selectedLetter) ? 'MOVIMENTO' : 'POSE'}</span></div>
              <div className="lesson-selector">
                <label htmlFor="lesson-letter">LETRA</label>
                <select id="lesson-letter" value={selectedLetter} onChange={(event) => setSelectedLetter(event.target.value as Letter)}>{ALPHABET.map((letter) => <option key={letter}>{letter}</option>)}</select>
              </div>
              <LetterAnimation key={selectedLetter} letter={selectedLetter} />
              <details className="lesson-details"><summary>Ver dicas de execução</summary>
              <div className="lesson-steps">
                <div><span>1</span><p><strong>Orientação da palma</strong>{lesson.palm}</p></div>
                <div><span>2</span><p><strong>Forma da mão</strong>{lesson.shape}</p></div>
                <div><span>3</span><p><strong>Movimento</strong>{lesson.movement}</p></div>
              </div>
              <div className="lesson-warning"><Info size={16} /><p><strong>Erro comum:</strong> {lesson.commonError}</p></div>
              </details>
              <div className="live-coach"><Lightbulb size={18} /><p><strong>Orientação ao vivo</strong>{learningFeedback}</p></div>
            </aside>
          )}

          {mode === 'practice' && (
            <aside className="result-panel practice-panel">
              <div className="panel-heading"><span>DESAFIO</span><span className="model-badge personal">{practiceHits} acertos</span></div>
              <div className="target-letter"><small>FAÇA A LETRA</small><strong>{practiceTarget}</strong>{DYNAMIC_LETTERS.has(practiceTarget) && <span><Video size={15} /> inclui movimento</span>}</div>
              <div className={`practice-feedback ${prediction.label === practiceTarget ? 'success' : ''}`}>
                {practiceCompleted ? <><Check size={22} /><span><strong>Tentativa concluída!</strong> Clique em Próxima letra para continuar.</span></> : <><Hand size={22} /><span><strong>{prediction.label ? `Estou vendo ${prediction.label}` : 'Sua vez'}</strong> Ajuste a mão até reconhecer.</span></>}
              </div>
              <button className="add-button" onClick={randomTarget}><RotateCcw size={17} /> Próxima letra</button>
              <div className="practice-note"><Info size={17} /><p>Este modo verifica a configuração capturada. Para aprender a execução correta, conte também com materiais produzidos por pessoas surdas e instrutores de Libras.</p></div>
            </aside>
          )}

          {mode === 'train' && (
            <aside className="result-panel training-panel">
              <div className="panel-heading"><span>CALIBRAÇÃO</span><span className="model-badge personal">{trainedLetters}/26 letras</span></div>
              <div className="training-target"><div><small>LETRA SELECIONADA</small><strong>{selectedLetter}</strong></div><span>{DYNAMIC_LETTERS.has(selectedLetter) ? <><Video size={15} /> movimento</> : <><Hand size={15} /> pose estática</>}</span></div>
              <div className="alphabet-grid">
                {ALPHABET.map((letter) => <button key={letter} className={`${selectedLetter === letter ? 'selected' : ''} ${letterCounts[letter] ? 'trained' : ''}`} onClick={() => setSelectedLetter(letter)}><span>{letter}</span>{letterCounts[letter] > 0 && <i>{DYNAMIC_LETTERS.has(letter) ? letterCounts[letter] : Math.min(99, letterCounts[letter])}</i>}</button>)}
              </div>
              <button className="add-button record-button" disabled={Boolean(capture)} onClick={beginCapture}><Video size={18} /> {DYNAMIC_LETTERS.has(selectedLetter) ? 'Gravar movimento' : 'Gravar exemplos'}</button>
              <div className="training-actions">
                <button onClick={exportData} disabled={!dataset.samples.length && !dataset.motions.length}><Download size={16} /> Exportar</button>
                <button onClick={() => importRef.current?.click()}><Upload size={16} /> Importar</button>
                <button className="danger" onClick={() => removeLetterData(selectedLetter)} disabled={!letterCounts[selectedLetter]}><Trash2 size={16} /> Limpar {selectedLetter}</button>
                <input ref={importRef} type="file" accept="application/json" hidden onChange={(event) => event.target.files?.[0] && importData(event.target.files[0])} />
              </div>
              <p className="capture-guide"><Save size={16} /> Recomendação: faça 3 gravações por letra, mudando um pouco a distância e o ângulo da mão.</p>
              {dataset.motions.some((m) => !m.encoding) && <p className="storage-warning">Você tem movimentos no formato antigo. Eles foram preservados para exportação, mas precisam ser regravados para reconhecer trajetória e rotação.</p>}
            </aside>
          )}
        </section>

        <div hidden={mode !== 'pilot'}><PilotPanel prediction={prediction} dataset={dataset} fps={camera.fps} running={camera.status === 'running' && mode === 'pilot'} /></div>

        <section className="scope-explainer">
          <div><span>O QUE ESTE APLICATIVO FAZ</span><h2>Datilologia: soletrar palavras</h2><p>O sistema reconhece letras do alfabeto manual para formar palavras em português. É útil para nomes, siglas e termos que precisam ser soletrados.</p></div>
          <MoveRight size={24} />
          <div><span>PRÓXIMO MÓDULO</span><h2>Libras: uma língua completa</h2><p>Traduzir Libras exige reconhecer sinais, expressões faciais, espaço, contexto e gramática próprios. Isso não é apenas juntar letras e ainda não é feito por este módulo.</p></div>
        </section>

        <section className="stats-row">
          <div><strong>{trainedLetters}</strong><span>letras calibradas</span></div>
          <div><strong>{dataset.samples.length}</strong><span>poses salvas</span></div>
          <div><strong>{dataset.motions.length}</strong><span>movimentos salvos</span></div>
          <div><strong>Local</strong><span>análise da câmera</span></div>
        </section>
        <ProductGuide onStart={() => setMode('train')} onPilot={() => setMode('pilot')} onErase={() => {
          if (window.confirm('Apagar todas as poses e movimentos salvos neste navegador? Arquivos exportados não serão removidos.')) { if (!clearDataset()) { setNotice('O navegador não permitiu remover os dados.'); return }; cancelCapture(); setDataset({ ...EMPTY_DATASET }); setNotice('Calibração local removida. Cópias exportadas podem ser importadas novamente.') }
        }} />
      </main>

      <footer><span><Hand size={16} /> Libras em Tudo</span><p>Protótipo educativo — não substitui tradução ou interpretação profissional de Libras.</p></footer>

      {notice && <div className="toast" role="status"><Info size={18} /><span>{notice}</span><button aria-label="Fechar aviso" onClick={() => setNotice(null)}><X size={16} /></button></div>}
    </div>
  )
}

export default App

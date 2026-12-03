import { useCallback, useEffect, useRef, useState } from 'react'
import { DrawingUtils, FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'
import type { Landmark } from '../lib/types'

export type HandFrame = {
  landmarks: Landmark[]
  handedness: string
  timestamp: number
}

type CameraStatus = 'idle' | 'loading' | 'running' | 'denied' | 'error'

const MODEL_PATH = '/models/hand_landmarker.task'

export function useHandTracking(onFrame: (frame: HandFrame | null) => void) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const landmarkerRef = useRef<HandLandmarker | null>(null)
  const animationRef = useRef<number>(0)
  const lastVideoTimeRef = useRef(-1)
  const lastInferenceRef = useRef(0)
  const onFrameRef = useRef(onFrame)
  const [status, setStatus] = useState<CameraStatus>('idle')
  const [fps, setFps] = useState(0)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const startToken = useRef(0)
  const starting = useRef(false)
  const frameCounterRef = useRef({ count: 0, startedAt: performance.now() })

  useEffect(() => { onFrameRef.current = onFrame }, [onFrame])

  const stop = useCallback(() => {
    startToken.current += 1
    starting.current = false
    cancelAnimationFrame(animationRef.current)
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    const canvas = canvasRef.current
    if (canvas) canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)
    setFps(0)
    setStatus('idle')
    onFrameRef.current(null)
  }, [])

  const render = useCallback(() => {
    const video = videoRef.current
    const canvas = canvasRef.current
    const landmarker = landmarkerRef.current
    if (!video || !canvas || !landmarker || !streamRef.current) return

    const context = canvas.getContext('2d')
    if (!context) return
    const width = video.videoWidth || 960
    const height = video.videoHeight || 720
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }

    context.save()
    context.clearRect(0, 0, width, height)
    context.translate(width, 0)
    context.scale(-1, 1)
    context.drawImage(video, 0, 0, width, height)
    context.restore()

    const now = performance.now()
    if (video.readyState >= 2 && video.currentTime !== lastVideoTimeRef.current && now - lastInferenceRef.current >= 45) {
      lastVideoTimeRef.current = video.currentTime
      lastInferenceRef.current = now
      let result
      try { result = landmarker.detectForVideo(video, now) } catch {
        stop()
        setStatus('error')
        setErrorMessage('O reconhecimento foi interrompido. Tente ativar a câmera novamente.')
        return
      }
      const rawLandmarks = result.landmarks[0]
      if (rawLandmarks) {
        const mirrored = rawLandmarks.map((point) => ({ ...point, x: 1 - point.x }))
        const drawing = new DrawingUtils(context)
        drawing.drawConnectors(mirrored, HandLandmarker.HAND_CONNECTIONS, { color: '#73c9c7', lineWidth: 4 })
        drawing.drawLandmarks(mirrored, { color: '#ffffff', fillColor: '#101915', radius: 4, lineWidth: 2 })
        onFrameRef.current({
          landmarks: rawLandmarks as Landmark[],
          handedness: result.handednesses[0]?.[0]?.categoryName ?? 'Right',
          timestamp: now,
        })
      } else {
        onFrameRef.current(null)
      }

      frameCounterRef.current.count += 1
      const elapsed = now - frameCounterRef.current.startedAt
      if (elapsed >= 1000) {
        setFps(Math.round(frameCounterRef.current.count * 1000 / elapsed))
        frameCounterRef.current = { count: 0, startedAt: now }
      }
    }
    animationRef.current = requestAnimationFrame(render)
  }, [stop])

  const start = useCallback(async () => {
    if (starting.current || streamRef.current) return
    starting.current = true
    const token = ++startToken.current
    setStatus('loading')
    setErrorMessage(null)
    try {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw new Error('Abra em localhost ou HTTPS para usar a câmera.')
      if (!landmarkerRef.current) {
        const vision = await FilesetResolver.forVisionTasks('/wasm')
        const options = {
          baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.5,
        } as const
        let model: HandLandmarker
        try { model = await HandLandmarker.createFromOptions(vision, options) }
        catch { model = await HandLandmarker.createFromOptions(vision, { ...options, baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'CPU' } }) }
        if (token !== startToken.current) { model.close(); return }
        landmarkerRef.current = model
      }
      if (token !== startToken.current) return
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false,
      })
      if (token !== startToken.current) { stream.getTracks().forEach((track) => track.stop()); return }
      streamRef.current = stream
      if (!videoRef.current) throw new Error('Elemento de vídeo não encontrado.')
      videoRef.current.srcObject = stream
      await videoRef.current.play()
      if (token !== startToken.current) return
      lastVideoTimeRef.current = -1
      lastInferenceRef.current = 0
      frameCounterRef.current = { count: 0, startedAt: performance.now() }
      setStatus('running')
      animationRef.current = requestAnimationFrame(render)
    } catch (error) {
      if (token !== startToken.current) return
      stop()
      const denied = error instanceof DOMException && ['NotAllowedError', 'PermissionDeniedError'].includes(error.name)
      setStatus(denied ? 'denied' : 'error')
      setErrorMessage(denied ? 'Permissão de câmera negada. Autorize pelo navegador para continuar.' : error instanceof DOMException && error.name === 'NotFoundError' ? 'Nenhuma webcam foi encontrada.' : error instanceof DOMException && error.name === 'NotReadableError' ? 'A câmera está ocupada ou indisponível. Feche outros aplicativos que a utilizam.' : error instanceof Error ? error.message : 'Não foi possível iniciar a câmera.')
    } finally {
      if (token === startToken.current) starting.current = false
    }
  }, [render, stop])

  useEffect(() => {
    const suspend = () => { if (document.hidden) stop() }
    document.addEventListener('visibilitychange', suspend)
    window.addEventListener('pagehide', stop)
    return () => { document.removeEventListener('visibilitychange', suspend); window.removeEventListener('pagehide', stop) }
  }, [stop])

  useEffect(() => () => {
    startToken.current += 1
    starting.current = false
    cancelAnimationFrame(animationRef.current)
    streamRef.current?.getTracks().forEach((track) => track.stop())
    landmarkerRef.current?.close()
    landmarkerRef.current = null
  }, [])

  return { videoRef, canvasRef, status, fps, errorMessage, start, stop }
}

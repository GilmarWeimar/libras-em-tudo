import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

export type SpeechLanguage = 'pt-BR' | 'en-US' | 'es-ES'

export const SPEECH_LANGUAGES: Array<{ value: SpeechLanguage; label: string }> = [
  { value: 'pt-BR', label: 'Português' },
  { value: 'en-US', label: 'English' },
  { value: 'es-ES', label: 'Español' },
]

export function useSpeechSynthesis(language: SpeechLanguage, allowOnlineVoice = false) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [speaking, setSpeaking] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const playbackTokenRef = useRef(0)
  const cancelAudioRef = useRef<(() => void) | null>(null)
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window

  useEffect(() => {
    if (!supported) return
    const loadVoices = () => setVoices(window.speechSynthesis.getVoices())
    loadVoices()
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices)
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices)
      window.speechSynthesis.cancel()
      playbackTokenRef.current += 1
      cancelAudioRef.current?.()
      audioRef.current?.pause()
    }
  }, [supported])

  const localVoice = useMemo(() => {
    const prefix = language.split('-')[0].toLowerCase()
    const local = voices.filter((voice) => voice.localService)
    const localMatch = local.find((voice) => voice.lang.toLowerCase() === language.toLowerCase())
      ?? local.find((voice) => voice.lang.toLowerCase().startsWith(prefix))
    if (localMatch || !allowOnlineVoice) return localMatch ?? null
    return voices.find((voice) => voice.lang.toLowerCase() === language.toLowerCase())
      ?? voices.find((voice) => voice.lang.toLowerCase().startsWith(prefix))
      ?? null
  }, [allowOnlineVoice, language, voices])

  const speak = useCallback((text: string) => {
    const cleanText = text.trim()
    if (!supported || (!localVoice && !allowOnlineVoice) || !cleanText) return false
    playbackTokenRef.current += 1
    cancelAudioRef.current?.()
    audioRef.current?.pause()
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(cleanText)
    utterance.lang = language
    if (localVoice) utterance.voice = localVoice
    utterance.rate = 0.95
    utterance.pitch = 1
    utterance.onstart = () => setSpeaking(true)
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => setSpeaking(false)
    window.speechSynthesis.speak(utterance)
    return true
  }, [allowOnlineVoice, language, localVoice, supported])

  const speakOnline = useCallback(async (text: string) => {
    const cleanText = text.trim()
    if (!allowOnlineVoice || !cleanText) return false
    if (supported) window.speechSynthesis.cancel()
    playbackTokenRef.current += 1
    cancelAudioRef.current?.()
    audioRef.current?.pause()
    const token = playbackTokenRef.current
    const languageCode = language.split('-')[0]
    const words = cleanText.split(/\s+/)
    const chunks: string[] = []
    let chunk = ''
    words.forEach((word) => {
      const candidate = chunk ? `${chunk} ${word}` : word
      if (candidate.length > 180 && chunk) {
        chunks.push(chunk)
        chunk = word
      } else chunk = candidate
    })
    if (chunk) chunks.push(chunk)

    try {
      setSpeaking(true)
      for (const part of chunks) {
        if (playbackTokenRef.current !== token) return false
        const parameters = new URLSearchParams({ ie: 'UTF-8', client: 'tw-ob', tl: languageCode, q: part })
        const audio = new Audio(`https://translate.google.com/translate_tts?${parameters.toString()}`)
        audioRef.current = audio
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(() => done(new Error('Tempo limite de reprodução.')), 60000)
          const done = (error?: Error) => {
            clearTimeout(timer)
            audio.onended = null
            audio.onerror = null
            audio.pause()
            cancelAudioRef.current = null
            if (error) reject(error); else resolve()
          }
          cancelAudioRef.current = () => done()
          audio.onended = () => done()
          audio.onerror = () => done(new Error('Falha ao reproduzir o áudio online.'))
          void audio.play().catch(() => done(new Error('Clique novamente para autorizar o áudio.')))
        })
      }
      if (playbackTokenRef.current !== token) return false
      setSpeaking(false)
      return true
    } catch {
      if (playbackTokenRef.current === token) setSpeaking(false)
      return false
    }
  }, [allowOnlineVoice, language, supported])

  const stop = useCallback(() => {
    playbackTokenRef.current += 1
    cancelAudioRef.current?.()
    audioRef.current?.pause()
    if (supported) window.speechSynthesis.cancel()
    setSpeaking(false)
  }, [supported])

  return {
    supported,
    speaking,
    voiceAvailable: Boolean(localVoice) || (allowOnlineVoice && supported),
    voiceName: localVoice?.name ?? (allowOnlineVoice && supported ? 'Seleção automática do navegador' : null),
    voiceIsLocal: localVoice?.localService ?? false,
    speak,
    speakOnline,
    stop,
  }
}

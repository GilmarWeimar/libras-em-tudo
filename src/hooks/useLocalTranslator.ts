import { useCallback, useEffect, useRef, useState } from 'react'
import type { SpeechLanguage } from './useSpeechSynthesis'

type TranslationStatus = 'idle' | 'checking' | 'downloading' | 'ready' | 'translating' | 'unavailable' | 'error'
type TranslationSource = 'local' | 'online' | null

const TARGET_CODE: Record<SpeechLanguage, 'pt' | 'en' | 'es'> = {
  'pt-BR': 'pt',
  'en-US': 'en',
  'es-ES': 'es',
}

export function useLocalTranslator(targetLanguage: SpeechLanguage, allowOnline = false) {
  const [status, setStatus] = useState<TranslationStatus>('idle')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [source, setSource] = useState<TranslationSource>(null)
  const translatorRef = useRef<BrowserTranslatorInstance | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const generationRef = useRef(0)
  const target = TARGET_CODE[targetLanguage]
  const supported = typeof window !== 'undefined' && 'Translator' in window

  useEffect(() => {
    generationRef.current += 1
    abortRef.current?.abort()
    translatorRef.current?.destroy()
    translatorRef.current = null
    setProgress(0)
    setError(null)
    setSource(target === 'pt' ? 'local' : null)
    setStatus(target === 'pt' ? 'ready' : 'idle')
    return () => {
      generationRef.current += 1
      abortRef.current?.abort()
      translatorRef.current?.destroy()
      translatorRef.current = null
    }
  }, [target, allowOnline])

  const prepare = useCallback(async () => {
    if (target === 'pt') return null
    if (translatorRef.current) return translatorRef.current
    if (!supported) {
      setStatus('unavailable')
      setError('Este navegador não oferece tradução local.')
      throw new Error('Tradução local não disponível neste navegador.')
    }

    const generation = generationRef.current
    try {
      setStatus('checking')
      setError(null)
      // create() precisa ser chamado antes do primeiro await para preservar
      // a ativação gerada pelo clique do usuário quando o pacote será baixado.
      const creation = Translator.create({
        sourceLanguage: 'pt',
        targetLanguage: target,
        monitor(monitor) {
          monitor.addEventListener('downloadprogress', (event) => {
            if (generation !== generationRef.current) return
            setStatus('downloading')
            setProgress(Math.round(event.loaded * 100))
          })
        },
      })
      const translator = await creation
      if (generation !== generationRef.current) { translator.destroy(); throw new Error('Idioma alterado; tente novamente.') }
      translatorRef.current = translator
      setProgress(100)
      setStatus('ready')
      return translator
    } catch (reason) {
      if (generation !== generationRef.current) throw reason
      const unavailable = reason instanceof DOMException && reason.name === 'NotSupportedError'
      setStatus(unavailable ? 'unavailable' : 'error')
      const message = reason instanceof Error ? reason.message : 'Não foi possível preparar a tradução.'
      setError(message)
      throw reason
    }
  }, [supported, target])

  const translateOnline = useCallback(async (text: string) => {
    const generation = generationRef.current
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    const timer = setTimeout(() => controller.abort(), 15000)
    const parameters = new URLSearchParams({ client: 'gtx', sl: 'pt', tl: target, dt: 't', q: text })
    try {
    const response = await fetch(`https://translate.googleapis.com/translate_a/single?${parameters.toString()}`, { signal: controller.signal })
    if (!response.ok) throw new Error(`Serviço de tradução respondeu ${response.status}.`)
    const payload = await response.json() as [Array<[string, string]>]
    if (generation !== generationRef.current) throw new Error('Idioma alterado; tente novamente.')
    const result = payload[0]?.map((segment) => segment[0]).join('')
    if (!result) throw new Error('O serviço não retornou uma tradução.')
    setSource('online')
    setError(null)
    setStatus('ready')
    return result
    } finally { clearTimeout(timer) }
  }, [target])

  const translate = useCallback(async (text: string) => {
    const generation = generationRef.current
    const cleanText = text.trim()
    if (!cleanText || target === 'pt') return cleanText
    setStatus('translating')
    try {
      // Quando o usuário autorizou o modo online, ele é intencionalmente
      // prioritário: evita aguardar indefinidamente o download do modelo local.
      if (allowOnline) {
        return await translateOnline(cleanText)
      }

      if (!supported) {
        setStatus('unavailable')
        setError('Autorize a tradução online para usar este navegador.')
        throw new DOMException('Tradução local indisponível.', 'NotSupportedError')
      }

      try {
        const translator = await prepare()
        if (!translator) return cleanText
        const result = await translator.translate(cleanText)
        if (generation !== generationRef.current) throw new Error('Idioma alterado; tente novamente.')
        setSource('local')
        setStatus('ready')
        return result
      } catch (localReason) {
        if (allowOnline) return await translateOnline(cleanText)
        throw localReason
      }
    } catch (reason) {
      if (generation !== generationRef.current) throw reason
      setStatus('error')
      const message = reason instanceof Error ? reason.message : 'A tradução falhou.'
      setError(message)
      throw reason
    }
  }, [allowOnline, prepare, supported, target, translateOnline])

  return { status, progress, error, source, localSupported: supported || target === 'pt', prepare, translate }
}

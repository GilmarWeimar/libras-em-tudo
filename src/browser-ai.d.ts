type BrowserTranslatorAvailability = 'unavailable' | 'downloadable' | 'downloading' | 'available'

interface BrowserTranslatorInstance {
  translate(input: string): Promise<string>
  destroy(): void
}

interface BrowserTranslatorMonitor extends EventTarget {
  addEventListener(type: 'downloadprogress', listener: (event: Event & { loaded: number }) => void): void
}

interface BrowserTranslatorFactory {
  availability(options: { sourceLanguage: string; targetLanguage: string }): Promise<BrowserTranslatorAvailability>
  create(options: {
    sourceLanguage: string
    targetLanguage: string
    monitor?: (monitor: BrowserTranslatorMonitor) => void
  }): Promise<BrowserTranslatorInstance>
}

declare const Translator: BrowserTranslatorFactory

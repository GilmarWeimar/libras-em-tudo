import { useState } from 'react'
import { readPreference, writePreference } from '../lib/storage'

export function ProductGuide({ onStart, onPilot, onErase }: { onStart: () => void; onPilot: () => void; onErase: () => void }) {
  const [open, setOpen] = useState(() => readPreference('libras.guide', '') !== 'seen')
  return <section className="product-guide">
    <div className="guide-heading"><span className="release-tag">PRÉ-PILOTO • EXPERIMENTAL</span><button onClick={() => setOpen(!open)} aria-expanded={open}>{open ? 'Recolher primeiros passos' : 'Primeiros passos e privacidade'}</button><button onClick={onPilot}>Avaliar em piloto</button></div>
    {open && <div className="guide-content"><div><h2>Pratique o alfabeto manual pela webcam</h2><p>Comece com uma letra, calibre sua mão e experimente soletrar. Algumas configurações possuem reconhecimento inicial; as demais precisam de exemplos na aba Ensinar.</p><ol><li>Ative a câmera em um ambiente iluminado.</li><li>Grave três exemplos da letra com apoio de um instrutor.</li><li>Use Reconhecer ou Digitar e confira o resultado.</li></ol><button onClick={() => { writePreference('libras.guide', 'seen'); setOpen(false); onStart() }}>Começar pela calibração</button></div>
    <div><h3>Seus dados neste dispositivo</h3><p>Vídeo: processado na memória, sem gravação. Calibração: pontos numéricos da mão salvos neste navegador. Texto: mantido nesta sessão. A tradução e voz online são opcionais e podem enviar texto ao provedor indicado.</p><p>Exportações são arquivos locais sob seu controle. Em um computador compartilhado, remova a calibração ao terminar. Não há cadastro, cobrança ou telemetria automática.</p><button className="danger" onClick={onErase}>Apagar calibração deste navegador</button><p className="small-note">As animações e correções são experimentais e aguardam revisão pedagógica. Este módulo soletra português; não traduz conversas em Libras.</p></div></div>}
  </section>
}

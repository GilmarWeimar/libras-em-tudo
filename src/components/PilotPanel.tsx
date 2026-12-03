import { useEffect, useRef, useState } from 'react'
import { ALPHABET } from '../lib/classifier'
import { MODEL_VERSION, summarizeTrials, type Trial } from '../lib/pilot'
import { downloadJson } from '../lib/storage'
import type { Prediction, TrainingDataset } from '../lib/types'

type Props = { prediction: Prediction; dataset: TrainingDataset; fps: number; running: boolean }
export function PilotPanel({ prediction, dataset, fps, running }: Props) {
  const [expected, setExpected] = useState<Trial['expected']>('B')
  const [trials, setTrials] = useState<Trial[]>([])
  const [started, setStarted] = useState<number | null>(null)
  const startedRef = useRef<number | null>(null)
  const [cohort, setCohort] = useState('personalized')
  const [baseChanged, setBaseChanged] = useState(false)
  const initialBase = useRef(dataset)
  useEffect(() => {
    if (!running) { startedRef.current = null; setStarted(null) }
  }, [running])
  useEffect(() => {
    if (dataset === initialBase.current) return
    if (trials.length) setBaseChanged(true)
    else initialBase.current = dataset
    startedRef.current = null
    setStarted(null)
  }, [dataset, trials.length])
  const summary = summarizeTrials(trials)
  const percent = (n: number | null) => n === null ? '—' : `${Math.round(n * 100)}%`
  const record = () => {
    const start = startedRef.current
    if (start === null || !running) return
    startedRef.current = null
    setTrials((list) => [...list, { expected, predicted: prediction.label, source: prediction.source,
      score: prediction.confidence, elapsedMs: Math.round(performance.now() - start), fps }])
    setStarted(null)
  }
  return <section className="pilot-panel" aria-labelledby="pilot-title">
    {baseChanged && <p role="status">A calibração mudou. Exporte os resultados anteriores e inicie uma nova sessão para não misturar bases diferentes.</p>}
    <div className="pilot-intro"><span className="eyebrow">PILOTO SUPERVISIONADO</span><h2 id="pilot-title">Avaliação da sessão</h2><p>Registre tentativas com um instrutor. O relatório desta sessão contém resultados e contagens, sem imagens, landmarks, texto digitado ou nomes.</p></div>
    <div className="pilot-grid">
      <div className="pilot-card">
        <h3>Teste uma tentativa</h3>
        <p>Escolha a letra esperada antes do gesto. Inicie, execute e registre a resposta ao terminar, inclusive quando estiver errada ou vazia. Não repita até acertar para só então registrar.</p>
        <label>Participante<select disabled={trials.length > 0 || started !== null} value={cohort} onChange={(e) => setCohort(e.target.value)}><option value="personalized">Pessoa que calibrou a base</option><option value="unseen">Pessoa que não participou da calibração</option></select></label>
        <label>Resultado esperado<select disabled={started !== null} value={expected} onChange={(e) => setExpected(e.target.value as Trial['expected'])}>{ALPHABET.map((l) => <option key={l}>{l}</option>)}<option value="none">Nenhuma letra / gesto fora do alfabeto</option></select></label>
        <div className="pilot-actions"><button disabled={!running || baseChanged || started !== null || trials.length >= 500} onClick={() => { const now = performance.now(); startedRef.current = now; setStarted(now) }}>Iniciar tentativa</button><button disabled={!running || started === null} onClick={record}>Registrar resposta</button>{started !== null && <button onClick={() => { startedRef.current = null; setStarted(null) }}>Cancelar</button>}</div>
        <p role="status">{!running ? 'Ative a câmera para iniciar.' : started !== null ? `Resposta atual: ${prediction.label ?? 'não reconhecida'}. Registre ao terminar.` : 'Pronto para a próxima tentativa.'}</p>
        <small>Até 500 tentativas. Resultados permanecem apenas nesta aba; exporte antes de sair. Tempo inclui execução e reação humana, não é latência de inferência.</small>
      </div>
      <div className="pilot-card"><h3>Resultados observados</h3><dl className="metric-grid"><div><dt>Tentativas</dt><dd>{summary.total}</dd></div><div><dt>Concordância</dt><dd>{percent(summary.agreement)}</dd></div><div><dt>Letras não reconhecidas</dt><dd>{percent(summary.rejection)}</dd></div><div><dt>Falsos positivos em negativos</dt><dd>{percent(summary.falsePositive)}</dd></div></dl>
        <p>Estes números descrevem as tentativas registradas manualmente. Não são uma certificação de precisão nem um estudo independente.</p>
        <div className="pilot-actions"><button disabled={!trials.length} onClick={() => downloadJson({ schemaVersion: 1, model: MODEL_VERSION, cohort, recordedAt: new Date().toISOString(), dataset: { poses: initialBase.current.samples.length, motions: initialBase.current.motions.filter((m) => m.encoding === 'trajectory-v2').length }, summary, trials }, 'libras-relatorio-piloto.json')}>Exportar relatório JSON</button>
        <button onClick={() => { if (trials.length && !window.confirm('Iniciar nova sessão? Exporte o relatório antes; as tentativas desta sessão serão removidas.')) return; setTrials([]); setBaseChanged(false); initialBase.current = dataset; startedRef.current = null; setStarted(null) }}>Nova sessão</button></div>
        <div className="trial-table"><table><caption>Últimas 10 tentativas</caption><thead><tr><th>Esperado</th><th>Resposta</th><th>Resultado</th></tr></thead><tbody>{trials.slice(-10).map((t, i) => <tr key={i}><td>{t.expected === 'none' ? 'Nenhuma' : t.expected}</td><td>{t.predicted ?? 'Nenhuma'}</td><td>{(t.expected === 'none' ? t.predicted === null : t.expected === t.predicted) ? 'Concordou' : 'Divergiu'}</td></tr>)}</tbody></table></div>
      </div>
    </div>
  </section>
}

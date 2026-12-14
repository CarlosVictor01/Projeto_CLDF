import { formatDuration, type Duration } from "../quiz/duration"
import { EmptyState } from './ListFeedback'
import { useEffect, useState } from 'react'
import { request } from '../quiz/api'

type Row = Duration & {id: string; name: string; position: number | null; status: string; correct: number; total: number; xp: number}
export function JourneyRanking({id}: {id: string}) {
  const [showRanking, setShowRanking] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [rows, setRows] = useState<Row[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    const load = () => request<Row[]>('/api/jornada/' + id + '/ranking').then(r => { if(active) { setRows(r); setLoaded(true); setError('') } }).catch(e => { if(active) setError(e.message) })
    void load(); const timer = setInterval(load, 5000)
    return () => { active = false; clearInterval(timer) }
  }, [id])
  const done = rows.filter(r => r.status === 'completed')
  const average = (key: 'correct' | 'xp') => done.length ? (done.reduce((s,r) => s + r[key],0)/done.length).toFixed(1) : '0'
  return <section className="my-4 rounded-xl bg-blue-50 p-4"><h3 className="font-bold">Ranking geral da Jornada</h3><div className="my-4 grid gap-3 sm:grid-cols-3">{[['Total de participações', rows.length], ['Média de acertos', average('correct')], ['Pontuação média', average('xp') + ' XP']].map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">{label}</p><strong className="mt-1 block text-2xl text-cldf-blue">{value}</strong></div>)}</div><button className="mb-4 rounded-xl border border-blue-200 bg-white px-4 py-2 font-bold text-cldf-blue" aria-expanded={showRanking} onClick={() => setShowRanking(v => !v)}>Ver Ranking Geral</button><p className="mb-3 text-sm">Somente respostas fora de turmas. Médias calculadas sobre conclusões.</p>{showRanking && rows.length > 0 && <div className="overflow-x-auto"><table className="w-full text-left"><thead><tr><th>Posição</th><th>Participante</th><th>Acertos</th><th>XP</th><th>Tempo</th></tr></thead><tbody>{rows.map(r => <tr key={r.id} className="border-t"><td className="py-2">{r.position ?? 'Pendente'}</td><th scope="row">{r.name}</th><td>{r.status === 'completed' ? `${r.correct}/${r.total}` : '—'}</td><td>{r.status === 'completed' ? r.xp : '—'}</td><td className="whitespace-nowrap tabular-nums" title={r.tempoMs == null ? undefined : r.tempoMs + " ms"}>{r.position ? formatDuration(r) : "—"}</td></tr>)}</tbody></table></div>}{loaded && !rows.length && <EmptyState>Nenhuma participação na Jornada. Convide os participantes a iniciar esta etapa.</EmptyState>}{error && <p role="alert">{error}</p>}</section>
}

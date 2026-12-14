import { QuestionAnalysis } from "./QuestionAnalysis"
import { reportStatus, quizLabel, journeyLabel } from "./reportStatus"
import type { filteredReport } from "../../../server/reportFilters"
import { EmptyState } from './ListFeedback'
import { useEffect, useState } from 'react'
import { request } from '../quiz/api'

type Quiz = {id: string; title: string; excluido?: boolean}
type Journey = {id: string; titulo: string; excluido?: boolean}
type Turma = {id: string; quizId: string; name: string}
export function ReportsPanel() {
  const [quizzes, setQuizzes] = useState<Quiz[]>([])
  const [turmas, setTurmas] = useState<Turma[]>([])
  const [journeys, setJourneys] = useState<Journey[]>([])
  const [jornadaId, setJourney] = useState('')
  const [situacao, setStatus] = useState('todos')
  const [modo, setModo] = useState('todos')
  const [quizId, setQuiz] = useState('')
  const [turmaId, setTurma] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    Promise.all([
      request<Quiz[]>('/api/quizzes?archived=true'),
      request<Turma[]>('/api/turmas'),
      request<Journey[]>('/api/jornadas?archived=true'),
    ]).then(([q,t,j]) => { setQuizzes(q); setTurmas(t); setJourneys(j) }).catch(e => setError(e.message))
  }, [])
  const query = new URLSearchParams({modo, quizId, turmaId, jornadaId, situacao}).toString()
  const [preview, setPreview] = useState<{query: string; data: ReturnType<typeof filteredReport>}>()
  const report = preview?.query === query ? preview.data : undefined
  const count = report?.stats.participants
  const [previewError, setPreviewError] = useState('')
  useEffect(() => {
    let active = true
    setPreview(undefined)
    setPreviewError('')
    request<ReturnType<typeof filteredReport>>('/api/relatorios?' + query + '&formato=json')
      .then(data => { if (active) setPreview({query, data}) })
      .catch(e => { if (active) setPreviewError(e.message) })
    return () => { active = false }
  }, [query])
  const input = 'mt-2 block w-full rounded-xl border border-blue-200 bg-white p-3'
  return <section aria-label="Filtros de relatórios" className="mt-3 rounded-3xl border-2 border-blue-100 bg-blue-50 p-5">
    <h3 className="font-display text-lg font-black text-cldf-blue">Filtros de exportação</h3>
    <p className="my-3 text-sm">Combine os filtros para exportar. Evento considera respostas vinculadas a turmas; Jornada considera respostas livres. Dados demonstrativos são excluídos.</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="min-w-0 sm:col-span-2">Situação / Excluídos
        <select aria-label="Situação / Excluídos" className={input} value={situacao} onChange={e => setStatus(e.target.value)}>
          {Object.entries(reportStatus).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <label>Modo<select aria-label="Modo" className={input} value={modo} onChange={e => { setModo(e.target.value); setTurma(''); setJourney('') }}><option value="todos">Todos</option><option value="evento">Evento</option><option value="jornada">Jornada</option></select></label>
      <label className="min-w-0">Quiz<select aria-label="Quiz" className={input} value={quizId} onChange={e => { setQuiz(e.target.value); setTurma('') }}><option value="">Todos</option>{quizzes.map(q => <option key={q.id} value={q.id}>{quizLabel(q)}</option>)}</select></label>
      <label className="min-w-0">Turma / Sessão<select aria-label="Turma / Sessão" className={input} value={turmaId} disabled={modo === 'jornada' || !!jornadaId} onChange={e => setTurma(e.target.value)}><option value="">Todas</option>{turmas.filter(t => !quizId || t.quizId === quizId).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
      <label className="min-w-0">Jornada
        <select aria-label="Jornada" className={input} value={jornadaId} disabled={modo === 'evento' || !!turmaId} onChange={e => setJourney(e.target.value)}>
          <option value="">Todas</option>
          {journeys.map(j => <option key={j.id} value={j.id}>{journeyLabel(j)}</option>)}
        </select>
      </label>
    </div>
    {previewError && <p role="alert">{previewError}</p>}
    {count === 0 && <EmptyState>Nenhuma participação encontrada. Altere o modo, o quiz ou a turma para consultar outros resultados.</EmptyState>}
    {count !== undefined && count > 0 && <p role="status" className="mt-4 text-sm">{count} {count === 1 ? 'registro encontrado' : 'registros encontrados'}</p>}
    <div className="mt-4 flex flex-wrap gap-3">{['csv','pdf'].map(f => <a key={f} className="rounded-xl bg-cldf-blue px-5 py-3 font-bold text-white" href={'/api/relatorios?' + query + '&formato=' + f}>Exportar {f.toUpperCase()}</a>)}</div>
    {report && <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {[["Participações", report.stats.participants], ["Concluídas", report.stats.completed],
        ["Média de acertos", report.stats.averageCorrect.toLocaleString("pt-BR", {maximumFractionDigits: 2})],
        ["Média de XP", report.stats.averageXP.toLocaleString("pt-BR", {maximumFractionDigits: 2})]].map(([label,value]) =>
        <div key={label} className="rounded-xl border border-blue-100 bg-white p-3">
          <p className="text-sm text-slate-600">{label}</p><strong className="text-xl text-cldf-blue">{value}</strong>
        </div>)}
    </div>}
    {!quizId && <p className="mt-4 text-sm text-slate-700">Selecione um quiz no filtro acima para visualizar o índice de erro por pergunta.</p>}
    {report?.analise && <QuestionAnalysis data={report.analise} />}
    {!!report?.rows.length && <details className="mt-5 rounded-2xl border border-blue-100 bg-white p-4">
      <summary className="cursor-pointer font-bold text-cldf-blue">Participações ({report.rows.length})</summary>
      <ul className="mt-3 divide-y divide-slate-100">
        {report.rows.map(row => <li key={row.id} className="break-words py-3 text-sm">
          <strong>{row.name}</strong> · {row.status === 'completed' ? row.correct + '/' + row.total + ' acertos · ' + row.xp + ' XP' : 'Pendente'}
          <p className="text-slate-600">{row.quiz} · {row.turma}</p>
        </li>)}
      </ul>
    </details>}
    {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
  </section>
}

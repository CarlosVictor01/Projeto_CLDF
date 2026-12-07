import { useEffect, useState } from 'react'
import { request } from '../quiz/api'

type Quiz = {id: string; title: string}
type Turma = {id: string; quizId: string; name: string}
export function ReportsPanel() {
  const [quizzes, setQuizzes] = useState<Quiz[]>([])
  const [turmas, setTurmas] = useState<Turma[]>([])
  const [modo, setModo] = useState('todos')
  const [quizId, setQuiz] = useState('')
  const [turmaId, setTurma] = useState('')
  const [error, setError] = useState('')
  useEffect(() => { Promise.all([request<Quiz[]>('/api/quizzes?archived=true'), request<Turma[]>('/api/turmas')]).then(([q,t]) => { setQuizzes(q); setTurmas(t) }).catch(e => setError(e.message)) }, [])
  const query = new URLSearchParams({modo, quizId, turmaId})
  const input = 'mt-2 block w-full rounded-xl border border-blue-200 bg-white p-3'
  return <section aria-label="Filtros de relatórios" className="mt-3 rounded-3xl border-2 border-blue-100 bg-blue-50 p-5">
    <h3 className="font-display text-lg font-black text-cldf-blue">Filtros de exportação</h3>
    <p className="my-3 text-sm">Combine os filtros para exportar. Evento considera respostas vinculadas a turmas; Jornada considera respostas livres. Dados demonstrativos são excluídos.</p>
    <div className="grid gap-3 sm:grid-cols-3">
      <label>Modo<select aria-label="Modo" className={input} value={modo} onChange={e => { setModo(e.target.value); setTurma('') }}><option value="todos">Todos</option><option value="evento">Evento</option><option value="jornada">Jornada</option></select></label>
      <label>Quiz<select aria-label="Quiz" className={input} value={quizId} onChange={e => { setQuiz(e.target.value); setTurma('') }}><option value="">Todos</option>{quizzes.map(q => <option key={q.id} value={q.id}>{q.title}</option>)}</select></label>
      <label>Turma / Sessão<select aria-label="Turma / Sessão" className={input} value={turmaId} disabled={modo === 'jornada'} onChange={e => setTurma(e.target.value)}><option value="">Todas</option>{turmas.filter(t => !quizId || t.quizId === quizId).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
    </div>
    <div className="mt-4 flex gap-3">{['csv','pdf'].map(f => <a key={f} className="rounded-xl bg-cldf-blue px-5 py-3 font-bold text-white" href={'/api/relatorios?' + query + '&formato=' + f}>Exportar {f.toUpperCase()}</a>)}</div>
    {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
  </section>
}

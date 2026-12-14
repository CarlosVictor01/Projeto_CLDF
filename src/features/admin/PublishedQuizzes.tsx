import { DeleteContentDialog } from "./DeleteContentDialog"
import { TurmaDialog, type Turma, type TurmaAction } from "./TurmaDialog"
import { EmptyState, ModeBadge } from './ListFeedback'
import { QuizAccordion } from "./QuizAccordion"
import { AdminBackLink } from "./AdminBackLink"
import { JourneyRanking } from "./JourneyRanking"
import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router"

import { request } from "../quiz/api"
import { Header } from "../../components/Header"
type Quiz = { modo: "evento" | "jornada"; turmasCount: number; journeyCount: number; id: string; title: string; theme: string; version: number; excluido?: boolean }
const button =
  "rounded-xl border border-blue-200 bg-white px-3 py-2 font-bold text-cldf-blue disabled:opacity-50"
function QuizCard({
  quiz,
  notify,
  reload, onDelete, journey = false, onNewTurma,
}: {
  onNewTurma: () => void
  journey?: boolean
  quiz: Quiz
  notify: (message: string) => void
  reload: () => void
  onDelete: () => void
}) {
  const [loaded, setLoaded] = useState(false)
  const [dialog, setDialog] = useState<TurmaAction | null>(null)
  const [turmas, setTurmas] = useState<Turma[]>([])
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  async function load() {
    const data = await request<Turma[]>("/api/quizzes/" + quiz.id + "/turmas")
    setTurmas(data)
    setLoaded(true)
  }
  useEffect(() => {
    if (!journey) load().catch((e) => setError(e.message))
  }, [quiz.id])
  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError("")
    try {
      await action()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <article
      className={
        "space-y-4"
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-black text-cldf-blue">
            {quiz.title}
          </h2>
          <p>
            {quiz.theme} · versão {quiz.version}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!journey && <button className={button} onClick={onNewTurma}>Nova Turma</button>}
          <Link className={button} to={"/admin/quizzes/" + quiz.id + "/editar"}>
            Editar Quiz
          </Link>
          <button disabled={busy} className={button} onClick={onDelete}>Excluir Quiz</button>
        </div>
      </div>
      {journey ? <JourneyRanking id={quiz.id} /> : <>
      {loaded && !turmas.length && <EmptyState>Nenhuma turma vinculada. Crie uma turma para compartilhar o QR Code.</EmptyState>}
      <ul className="my-4 space-y-3">{turmas.map(t => <li key={t.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex flex-wrap items-center gap-2"><ModeBadge mode="evento" /><strong>{t.name}</strong></div><p>{t.date ? new Date(t.date).toLocaleString('pt-BR') : 'Data não registrada'} · {t.participants} participantes</p><div className="flex flex-wrap gap-2"><Link className={button} to={'/admin/quizzes/turma/'+t.id+'/qr'}>QR Code</Link>
        <Link className={button} to={'/admin/quizzes/turma/'+t.id+'/ranking'}>Ranking da turma</Link>

        <button disabled={busy} className={button} onClick={() => setDialog({ turma: t, action: t.status === "open" ? "close" : "reopen" })}>
          {t.status === "open" ? "Encerrar turma" : "Reabrir turma"}
        </button>
        <button disabled={busy} className={button} onClick={() => setDialog({ turma: t, action: "edit" })}>Editar turma</button>
        <button disabled={busy} className={button} onClick={() => setDialog({ turma: t, action: "delete" })}>Excluir turma</button>
      </div></li>)}</ul>
      {dialog && <TurmaDialog {...dialog}
        onDismiss={() => {
          setDialog(null)
          if (dialog.action === "edit") void run(load)
        }}
        onSuccess={message => {
          setDialog(null)
          notify(message)
          void run(load)
          if (dialog.action === "delete") reload()
        }}
      />}
      </>}
      {error && (
        <p role="alert" className="mt-3 text-red-700">
          {error}
        </p>
      )}
    </article>
  )
}
export function PublishedQuizzes() {
  const navigate = useNavigate()
  const [notice, setNotice] = useState<{ message: string }>()
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(undefined), 3500)
    return () => window.clearTimeout(timer)
  }, [notice])
  const [mode, setMode] = useState<'evento' | 'jornada'>('evento')
  const [deleting, setDeleting] = useState<Quiz>()
  const [linkQuiz, setLinkQuiz] = useState('')
  const [newTurma, setNewTurma] = useState(false)

  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [quizzes, setQuizzes] = useState<Quiz[]>([])
  const [error, setError] = useState("")
  const load = () => {
    request<Quiz[]>("/api/quizzes")
      .then(items => { setQuizzes(items.filter(q => !q.excluido)); setLoaded(true) })
      .catch((e) => setError(e.message))
  }
  useEffect(load, [])
  const visible = quizzes.filter(q => mode === 'jornada' ? q.modo === 'jornada' : q.modo === 'evento' || q.turmasCount > 0)
  return (
    <div className="min-h-screen bg-cldf-bg font-body">
      <Header role="admin" />
      <main className="mx-auto max-w-4xl px-4 py-6">
        <div className="mb-5"><AdminBackLink /></div>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h1 className="font-display text-3xl font-black text-cldf-blue">
            Quizzes publicados
          </h1>
          <Link to="/admin/quizzes/novo" className={button}>
            Criar novo quiz
          </Link>
        </div>
        {notice && <p role="status" className="pointer-events-none fixed inset-x-4 bottom-5 z-40 mx-auto w-fit max-w-full rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 font-semibold text-emerald-900 shadow-lg">{notice.message}</p>}
        <nav aria-label="Modo dos quizzes" className="mb-5 flex gap-3">{(['evento', 'jornada'] as const).map(m => <button key={m} aria-pressed={mode === m} className={'rounded-full px-6 py-3 font-bold ' + (mode === m ? 'bg-cldf-blue text-white' : 'bg-white text-cldf-blue')} onClick={() => { setMode(m) }}>{m === 'evento' ? 'Evento' : 'Jornada'}</button>)}</nav>
        {mode === 'evento' && <button className="mb-5 rounded-xl bg-cldf-blue p-4 font-bold text-white" onClick={() => setNewTurma(!newTurma)}>Nova Turma / Vincular Quiz</button>}
        {mode === 'evento' && newTurma && <form className="mb-5 space-y-3 rounded-2xl bg-white p-5" onSubmit={async e => { e.preventDefault(); const form = e.currentTarget; const data = Object.fromEntries(new FormData(form)); setBusy(true); setError(''); try { const created = await request<{id: string}>('/api/quizzes/' + linkQuiz + '/turmas', data); navigate('/admin/quizzes/turma/' + created.id + '/qr') } catch(e) { setError((e as Error).message) } finally { setBusy(false) } }}><label className="block">Quiz<select aria-label="Quiz" required className="block w-full rounded-xl border p-3" value={linkQuiz} onChange={e => setLinkQuiz(e.target.value)}><option value="">Escolha qualquer quiz</option>{quizzes.map(q => <option key={q.id} value={q.id}>{q.title} ({q.modo})</option>)}</select></label><label className="block">Nome da turma/palestra<input className="block w-full rounded-xl border p-3" name="name" required maxLength={100} /></label><button disabled={busy} className={button}>Criar turma</button></form>}
        {error && <p role="alert">{error}</p>}
        <div className="space-y-5">
          {loaded && !visible.length && <EmptyState>{mode === 'evento'
            ? 'Nenhum evento disponível. Vincule um quiz a uma nova turma.'
            : 'Nenhum quiz na Jornada. Crie um quiz ou altere o modo de um quiz existente.'}</EmptyState>}
          {visible.map(q => <QuizAccordion mode={q.modo} key={q.id + mode} title={q.title} theme={q.theme} badge={mode === 'evento' ? `${q.turmasCount} ${q.turmasCount === 1 ? 'turma' : 'turmas'}` : `${q.journeyCount} participações`}><QuizCard quiz={q} onDelete={() => setDeleting(q)} notify={message => setNotice({ message })} reload={load} journey={mode === 'jornada'} onNewTurma={() => {setLinkQuiz(q.id);setNewTurma(true); window.scrollTo({top:0,behavior:'smooth'})}} /></QuizAccordion>)}
        </div>
        {deleting && <DeleteContentDialog kind="quiz" id={deleting.id} title={deleting.title}
          onDismiss={() => setDeleting(undefined)}
          onDeleted={() => {
            setQuizzes(items => items.filter(q => q.id !== deleting.id))
            if (linkQuiz === deleting.id) setLinkQuiz("")
            setDeleting(undefined)
            setNotice({ message: "Quiz excluído. Histórico preservado em Relatórios." })
          }} />}
      </main>
    </div>
  )
}

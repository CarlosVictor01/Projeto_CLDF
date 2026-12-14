import { formatDuration, type Duration } from "./duration"
import { BottomNav } from "../learning/BottomNav"
import { useEffect, useRef, useState } from "react"
import { Link, useLoaderData, useNavigate, useRevalidator, useSearchParams } from "react-router"
import { request } from "./api"
import { Header } from "../../components/Header"
export type PublishedQuiz = Duration & {
  elapsedMs: number
  id: string
  turmaId: string | null
  title: string
  turma: string
  closed: boolean
  status: string
  correct: number
  total: number
  xp: number
  xpEarned?: number
  answers: { questionId: string; selected: number; correct: boolean }[]
  questions: {
    id: string
    text: string
    options: string[]
    correct?: number
    explanation?: string
  }[]
}
export default function Participar() {
  const loaded = useLoaderData() as PublishedQuiz
  return <QuizAttempt key={loaded.id} loaded={loaded} />
}

function readClock(start: { current: number | null }) {
  const now = Date.now()
  if (!start.current || !Number.isFinite(start.current) || start.current <= 0 || start.current > now) {
    start.current = now
    return 0
  }
  return Math.max(0, now - start.current)
}

function QuizAttempt({ loaded }: { loaded: PublishedQuiz }) {
  const { revalidate, state } = useRevalidator()
  const [attempt, setAttempt] = useState(loaded)
  const [elapsed, setElapsed] = useState(() => {
    const resume = loaded.turmaId !== null || loaded.answers.length > 0
    return resume && Number.isFinite(loaded.elapsedMs) && loaded.elapsedMs > 0 ? loaded.elapsedMs : 0
  })
  const start = useRef<number | null>(null)
  const interval = useRef<number | undefined>(undefined)
  const [paused, setPaused] = useState(false)
  const running = !paused && !attempt.closed && attempt.status !== "completed" && attempt.tempoMs == null
  useEffect(() => {
    if (!running) return
    if (start.current === null) start.current = Date.now() - elapsed
    const tick = () => setElapsed(readClock(start))
    interval.current = window.setInterval(tick, 200)
    document.addEventListener("visibilitychange", tick)
    return () => {
      window.clearInterval(interval.current)
      document.removeEventListener("visibilitychange", tick)
    }
  }, [running])
  function freeze() {
    window.clearInterval(interval.current)
    const tempoMs = attempt.tempoMs ?? readClock(start)
    setPaused(true)
    setElapsed(tempoMs)
    return { tempoMs, tempoSegundos: Math.floor(tempoMs / 1000) }
  }
  const [index, setIndex] = useState(
    Math.min(loaded.answers.length, loaded.total - 1),
  )
  const [selected, setSelected] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const q = attempt.questions[index]
  const answer = attempt.answers.find((a) => a.questionId === q.id)
  const dialog = useRef<HTMLDialogElement>(null)
  const navigate = useNavigate()
  const [exitError, setExitError] = useState("")
  const [params] = useSearchParams()
  const trail = params.get("trilha")
  const returnPath = trail ? "/jornada?trilha=" + encodeURIComponent(trail) : "/jornada"
  const destination = useRef(returnPath)
  function retry() {
    window.clearInterval(interval.current)
    setElapsed(0)
    start.current = Date.now()
    // Refresh the authenticated loader, retaining the selected journey.
    void revalidate()
  }
  function confirmExit(path: string) {
    if (busy) return
    destination.current = path === "/jornada" ? returnPath : path
    setExitError("")
    dialog.current?.showModal()
  }
  async function saveAndExit() {
    setBusy(true)
    setExitError("")
    const answers = attempt.answers.map(({ questionId, selected }) => ({ questionId, selected }))
    if (!answer && selected !== null) answers.push({ questionId: q.id, selected })
    try {
      await request("/api/participacoes/" + attempt.id + "/conclusao", { partial: true, answers, ...freeze() })
      await navigate(destination.current, { replace: true })
    } catch (e) {
      setPaused(false)
      setExitError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  async function act(finish = false) {
    setBusy(true)
    setError("")
    try {
      setAttempt(
        await request<PublishedQuiz>(
          "/api/participacoes/" +
            attempt.id +
            (finish ? "/conclusao" : "/respostas/" + q.id),
          finish ? freeze() : { selected, ...(index + 1 === attempt.total ? freeze() : {}) },
          finish ? "POST" : "PUT",
        ),
      )
    } catch (e) {
      setPaused(false)
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="h-dvh overflow-y-scroll bg-slate-50 font-body">
      <Header role="participante" />
      <main className="mx-auto w-full max-w-xl break-words px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))]">
        <div className="sticky top-0 z-10 mb-5 flex h-14 items-center justify-between bg-slate-50/95 backdrop-blur">
        {attempt.closed || attempt.status === "completed" ? (
          <Link className="inline-block font-bold text-cldf-blue" to={returnPath}>← Jornada</Link>
        ) : (
          <button className="min-h-11 font-bold text-cldf-blue" disabled={busy}
            onClick={() => { confirmExit("/jornada") }}>← Jornada</button>
        )}
        {attempt.status !== "completed" && (
          <span role="timer" aria-label="Tempo decorrido" className="inline-flex h-9 w-28 shrink-0 items-center justify-center gap-2 rounded-full border border-slate-200 bg-white font-mono text-sm font-semibold tabular-nums">
            <span aria-hidden="true">⏱</span>{formatDuration({tempoMs: attempt.tempoMs ?? elapsed}, true)}
          </span>
        )}
        </div>
        <dialog ref={dialog} role="dialog" aria-labelledby="exit-title" aria-describedby="exit-info"
          onCancel={event => { if (busy) event.preventDefault() }}
          className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-3xl bg-white p-6 text-slate-800 shadow-xl backdrop:bg-slate-950/60">
          <h2 id="exit-title" className="font-display text-xl font-bold text-cldf-blue">Deseja realmente abandonar o quiz?</h2>
          <p id="exit-info" className="my-4">As respostas das questões que você já respondeu serão salvas e o XP correspondente aos seus acertos será contabilizado automaticamente.</p>
          {attempt.turmaId && (attempt.answers.length > 0 || selected !== null) &&
            <p className="mb-4 text-sm font-semibold">Essa ação encerra sua participação nesta turma.</p>}
          {exitError && <p role="alert" className="mb-3 text-red-700">{exitError}</p>}
          <button disabled={busy} className="w-full rounded-xl border border-cldf-blue p-3 font-bold text-cldf-blue"
            onClick={() => dialog.current?.close()}>Continuar quiz</button>
          <button disabled={busy} className="mt-3 w-full rounded-xl bg-cldf-blue p-3 font-bold text-white disabled:opacity-60"
            onClick={saveAndExit}>{busy ? "Salvando…" : "Sair e salvar XP"}</button>
        </dialog>
        <section className="rounded-3xl bg-white p-6 shadow-lg">
          <p className="text-sm text-slate-600">{attempt.turma}</p>
          <h1 className="mb-4 font-display text-2xl font-black text-cldf-blue">
            {attempt.title}
          </h1>
          {attempt.status === "completed" ? (
            <div role="status" className="space-y-5 text-center">
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-6">
                <span className="text-5xl" aria-hidden>🏆</span>
                <h2 className="mt-3 text-xl font-bold">Participação concluída!</h2>
                <p className="my-3 text-4xl font-black text-cldf-blue">+{attempt.xpEarned ?? attempt.xp} XP</p>
                <p className="font-semibold">{Math.round(100 * attempt.correct / attempt.total)}% · {attempt.correct} de {attempt.total} acertos</p>
                <p className="mt-2 font-semibold tabular-nums">Tempo: {formatDuration(attempt)}</p>
              </div>
              <p>{attempt.correct === attempt.total ? "Você acertou todas as questões!" : attempt.turmaId
                ? "Revise as respostas para entender os pontos que faltaram."
                : "Revise as respostas e tente novamente. Alcance 100% para avançar na trilha."}</p>
              {!attempt.turmaId && attempt.correct < attempt.total && (
                <button disabled={state !== "idle"} onClick={retry}
                  className="w-full rounded-xl bg-cldf-blue p-4 font-bold text-white disabled:opacity-60">
                  {state === "idle" ? "Tentar 100% novamente" : "Iniciando…"}
                </button>
              )}
              <Link className="block rounded-xl border border-cldf-blue p-4 font-bold text-cldf-blue" to={returnPath}>
                {attempt.correct < attempt.total ? "Voltar à trilha" : "Continuar Jornada"}
              </Link>
              <details className="rounded-xl border border-slate-200 p-4 text-left">
                <summary className="cursor-pointer font-bold">Revisar conteúdo</summary>
                <ol className="mt-4 space-y-4">{attempt.questions.map(question => <li key={question.id}><h3 className="font-bold">{question.text}</h3><p>{question.correct === undefined ? "Não respondida" : "Resposta correta: " + question.options[question.correct]}</p>{question.explanation && <p>{question.explanation}</p>}</li>)}</ol>
              </details>
              <Link
                className="block rounded-xl bg-cldf-blue p-4 font-bold text-white"
                to="/progresso"
              >
                Ver minha evolução
              </Link>
            </div>
          ) : (
            <>
              <label className="block">
                Questão {index + 1} de {attempt.total}
                <progress
                  className="my-3 block h-2 w-full overflow-hidden rounded-full accent-sky-600"
                  value={index + 1}
                  max={attempt.total}
                />
              </label>
              {attempt.closed && (
                <p role="alert" className="mb-4 rounded-xl bg-amber-50 p-3">
                  Esta turma foi encerrada. Suas respostas confirmadas estão
                  salvas.
                </p>
              )}
              <fieldset className="min-w-0" disabled={busy || !!answer || attempt.closed}>
                <legend className="mb-4 text-lg font-bold">{q.text}</legend>
                <div className="space-y-3">
                  {q.options.map((option, i) => (
                    <label
                      key={i}
                      className={
                        "flex min-h-14 flex-wrap items-center gap-3 rounded-xl border-2 p-4 motion-safe:transition-colors " +
                        (answer
                          ? answer.selected === i
                            ? answer.correct
                              ? "bg-emerald-100 border-emerald-500 text-emerald-950"
                              : "bg-rose-100 border-rose-500 text-rose-950"
                            : q.correct === i ? "bg-emerald-50 border-emerald-400" : "border-slate-200"
                          : selected === i
                            ? "cursor-pointer border-sky-500 bg-sky-50/80 ring-2 ring-sky-500/20"
                            : "cursor-pointer border-slate-200 hover:border-sky-300")
                      }
                    >
                      <input
                        type="radio"
                        name={q.id}
                        checked={(answer?.selected ?? selected) === i}
                        onChange={() => setSelected(i)}
                      />
                      <span className="min-w-0 flex-1 basis-32 break-words">{option}</span>
                      {answer && (answer.selected === i || q.correct === i) && (
                        <span className="rounded-full bg-white/80 px-2 py-1 text-xs font-bold">
                          {answer.selected !== i ? "Correta" : answer.correct ? "✓ +16 XP" : "✕ Incorreta"}
                        </span>
                      )}
                    </label>
                  ))}
                </div>
              </fieldset>
              {answer && (
                <div
                  role="status"
                  className={
                    "mt-4 rounded-xl p-4 " +
                    (answer.correct
                      ? "bg-green-50 text-green-900"
                      : "bg-rose-50 text-rose-900")
                  }
                >
                  <strong>
                    {answer.correct
                      ? "Resposta correta!"
                      : "Resposta incorreta."}
                  </strong>
                  {!answer.correct && (
                    <p>Resposta correta: {q.options[q.correct!]}</p>
                  )}
                  {answer.correct && <p className="text-sm">Na Jornada, só a melhoria do seu recorde soma XP ao perfil.</p>}
                  {q.explanation && <p>{q.explanation}</p>}
                </div>
              )}
              {!answer ? (
                <button
                  disabled={selected === null || busy || attempt.closed}
                  className="mt-5 w-full rounded-xl bg-cldf-blue p-4 font-bold text-white disabled:opacity-50"
                  onClick={() => act()}
                >
                  Confirmar resposta
                </button>
              ) : index < attempt.total - 1 ? (
                <button
                  className="mt-5 w-full rounded-xl bg-cldf-blue p-4 font-bold text-white"
                  onClick={() => {
                    setIndex(index + 1)
                    setSelected(null)
                  }}
                >
                  Próxima questão →
                </button>
              ) : (
                <button
                  disabled={busy || attempt.closed}
                  className="mt-5 w-full rounded-xl bg-cldf-blue p-4 font-bold text-white disabled:opacity-50"
                  onClick={() => act(true)}
                >
                  Concluir quiz
                </button>
              )}
            </>
          )}
          {error && (
            <p role="alert" className="mt-4 text-red-700">
              {error}
            </p>
          )}
        </section>
      </main>
      <BottomNav onLeave={attempt.closed || attempt.status === "completed" ? undefined : confirmExit} />
    </div>
  )
}

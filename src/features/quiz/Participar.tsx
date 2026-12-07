import { useState } from "react"
import { Link, useLoaderData } from "react-router"
import { request } from "./api"
import { Header } from "../../components/Header"
export type PublishedQuiz = {
  id: string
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
  const [attempt, setAttempt] = useState(loaded)
  const [index, setIndex] = useState(
    Math.min(loaded.answers.length, loaded.total - 1),
  )
  const [selected, setSelected] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const q = attempt.questions[index]
  const answer = attempt.answers.find((a) => a.questionId === q.id)
  async function act(finish = false) {
    setBusy(true)
    setError("")
    try {
      setAttempt(
        await request<PublishedQuiz>(
          "/api/participacoes/" +
            attempt.id +
            (finish ? "/conclusao" : "/respostas/" + q.id),
          finish ? {} : { selected },
          finish ? "POST" : "PUT",
        ),
      )
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="min-h-screen bg-cldf-bg font-body">
      <Header role="participante" />
      <main className="mx-auto max-w-xl px-4 py-6">
        <Link className="mb-5 inline-block font-bold text-cldf-blue" to="/jornada">← Jornada</Link>
        <section className="rounded-3xl bg-white p-6 shadow-lg">
          <p className="text-sm text-slate-600">{attempt.turma}</p>
          <h1 className="mb-4 font-display text-2xl font-black text-cldf-blue">
            {attempt.title}
          </h1>
          {attempt.status === "completed" ? (
            <div role="status" className="space-y-5 text-center">
              <span className="text-6xl" aria-hidden>
                🏅
              </span>
              <h2 className="text-2xl font-bold">Participação concluída!</h2>
              <p className="text-xl">
                {attempt.correct} de {attempt.total} acertos
              </p>
              <p className="text-3xl font-black text-cldf-blue">
                +{attempt.xpEarned ?? attempt.xp} XP
              </p>
              <p>Resultado salvo. Na Jornada, você ganha 16 XP por novo acerto acima do seu melhor resultado.</p>
              <Link className="block rounded-xl border border-cldf-blue p-4 font-bold text-cldf-blue" to="/jornada">{attempt.correct < attempt.total ? 'Voltar à trilha e tentar 100% novamente' : 'Continuar Jornada'}</Link>
              <details className="rounded-xl border border-slate-200 p-4 text-left">
                <summary className="cursor-pointer font-bold">Revisar conteúdo</summary>
                <ol className="mt-4 space-y-4">{attempt.questions.map(question => <li key={question.id}><h3 className="font-bold">{question.text}</h3><p>Resposta correta: {question.options[question.correct!]}</p>{question.explanation && <p>{question.explanation}</p>}</li>)}</ol>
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
                  className="my-3 w-full accent-blue-800"
                  value={attempt.answers.length}
                  max={attempt.total}
                />
              </label>
              {attempt.closed && (
                <p role="alert" className="mb-4 rounded-xl bg-amber-50 p-3">
                  Esta turma foi encerrada. Suas respostas confirmadas estão
                  salvas.
                </p>
              )}
              <fieldset disabled={busy || !!answer || attempt.closed}>
                <legend className="mb-4 text-lg font-bold">{q.text}</legend>
                <div className="space-y-3">
                  {q.options.map((option, i) => (
                    <label
                      key={i}
                      className={
                        "flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 p-4 " +
                        ((answer?.selected ?? selected) === i
                          ? "border-cldf-blue bg-blue-50"
                          : "border-slate-200")
                      }
                    >
                      <input
                        type="radio"
                        name={q.id}
                        checked={(answer?.selected ?? selected) === i}
                        onChange={() => setSelected(i)}
                      />
                      {option}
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
                      : "bg-amber-50 text-amber-900")
                  }
                >
                  <strong>
                    {answer.correct
                      ? "Resposta correta!"
                      : "Vamos aprender juntos."}
                  </strong>
                  {!answer.correct && (
                    <p>Resposta correta: {q.options[q.correct!]}</p>
                  )}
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
                  Próxima questão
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
    </div>
  )
}

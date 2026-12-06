import { useEffect, useRef, useState, type FormEvent } from "react"
import { Link } from "react-router"
import { QRCodeSVG } from "qrcode.react"
import { request } from "../quiz/api"
import { Logout } from "../auth/Login"
type Quiz = { id: string; title: string; theme: string; version: number; archivedAt: string | null }
type Turma = {
  id: string
  name: string
  code: string
  status: string
  demo: boolean
  quizVersion: number
}
type Row = {
  id: string
  name: string
  position: number | null
  status: string
  correct: number
  total: number
  xp: number
  percent: number | null
}
type Report = {
  rows: Row[]
  stats: {
    participants: number
    completed: number
    averageCorrect: number
    averageXP: number
  }
}
const button =
  "rounded-xl border border-blue-200 bg-white px-4 py-3 font-bold text-cldf-blue disabled:opacity-50"
function Exports({ path }: { path: string }) {
  return (
    <span className="flex flex-wrap gap-2">
      {["csv", "pdf"].map((f) => (
        <a
          className={button}
          key={f}
          href={"/api/relatorios/" + path + "?formato=" + f}
        >
          Exportar {f.toUpperCase()}
        </a>
      ))}
    </span>
  )
}
function QuizCard({
  quiz,
  index,
  reload,
}: {
  quiz: Quiz
  index: number
  reload: () => void
}) {
  const [turmas, setTurmas] = useState<Turma[]>([])
  const [selected, setSelected] = useState("")
  const [report, setReport] = useState<Report>()
  const [panel, setPanel] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const [origin, setOrigin] = useState(location.origin)
  const qr = useRef<HTMLDivElement>(null)
  const turma = turmas.find((t) => t.id === selected)
  const url = origin.replace(/\/$/, "") + "/participar/" + (turma?.code || "")
  async function load() {
    const data = await request<Turma[]>("/api/quizzes/" + quiz.id + "/turmas")
    setTurmas(data)
    setSelected((current) => current || data[0]?.id || "")
  }
  useEffect(() => {
    load().catch((e) => setError(e.message))
  }, [quiz.id])
  useEffect(() => {
    setReport(undefined)
    if (!selected || panel !== "ranking") return
    let active = true
    const poll = async () => {
      try {
        const data = await request<Report>(
          "/api/turmas/" + selected + "/participantes",
        )
        if (active) {
          setReport(data)
          setError("")
        }
      } catch (e) {
        if (active) setError((e as Error).message)
      }
    }
    void poll()
    const timer = setInterval(poll, 5000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [selected, panel])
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
  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form))
    if (typeof values.date === 'string' && values.date) values.date = new Date(values.date).toISOString()
    void run(async () => {
      const t = await request<Turma>(
        "/api/quizzes/" + quiz.id + "/turmas",
        values,
      )
      await load()
      setSelected(t.id)
      setPanel("qr")
      form.reset()
    })
  }
  function downloadQR() {
    const svg = qr.current?.querySelector("svg")
    if (!svg) return
    const blob = new Blob([new XMLSerializer().serializeToString(svg)], {
      type: "image/svg+xml",
    })
    const href = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = href
    a.download = "qr-cldf.svg"
    a.click()
    setTimeout(() => URL.revokeObjectURL(href), 1000)
  }
  return (
    <article
      className={
        "rounded-3xl border border-blue-100 p-5 shadow-sm " +
        (index % 2 ? "bg-slate-100" : "bg-white")
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-black text-cldf-blue">
            {quiz.title}
          </h2>
          <p>
            {quiz.theme} · versão {quiz.version}
            {quiz.archivedAt && ' · Arquivado (histórico preservado)'}
          </p>
        </div>
        {!quiz.archivedAt && <div className="flex gap-2">
          <Link className={button} to={"/admin/quizzes/" + quiz.id + "/editar"}>
            Editar
          </Link>
          <button
            disabled={busy}
            className={button}
            onClick={() => {
              if (
                confirm(
                  "Excluir este quiz? Caso existam turmas, ele será arquivado e o histórico preservado.",
                )
              )
                void run(async () => {
                  await request("/api/quizzes/" + quiz.id, undefined, "DELETE")
                  reload()
                })
            }}
          >
            Excluir
          </button>
        </div>}
      </div>
      {!quiz.archivedAt && <details className="my-5 rounded-xl border border-blue-100 p-4">
        <summary className="cursor-pointer font-bold text-cldf-blue">
          Criar nova turma
        </summary>
        <form onSubmit={create} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label>
            Nome da turma
            <input
              name="name"
              required
              maxLength={100}
              className="block w-full rounded-xl border bg-white p-3"
              placeholder="Escola X — Matutino"
            />
          </label>
          <label>
            Data e hora (opcional)
            <input
              name="date"
              type="datetime-local"
              className="block w-full rounded-xl border bg-white p-3"
            />
          </label>
          <button disabled={busy} className={button}>
            Criar turma e QR Code
          </button>
        </form>
      </details>}
      <label className="block font-bold">
        Turma / sessão
        <select
          className="my-2 block w-full rounded-xl border bg-white p-3 font-normal"
          value={selected}
          onChange={(e) => {
            setSelected(e.target.value)
            setMessage("")
          }}
        >
          <option value="" disabled>
            Selecione uma turma
          </option>
          {turmas.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} · {t.status === "open" ? "Aberta" : "Encerrada"} · v
              {t.quizVersion}
            </option>
          ))}
        </select>
      </label>
      {turma && (
        <>
          <div className="my-4 flex flex-wrap gap-2">
            <button
              className={button}
              onClick={() => setPanel(panel === "qr" ? "" : "qr")}
            >
              Gerar QR Code
            </button>
            <button
              className={button}
              onClick={() => setPanel(panel === "ranking" ? "" : "ranking")}
            >
              Inscritos e ranking
            </button>
            <button
              disabled={busy}
              className={button}
              onClick={() => {
                if (
                  confirm(
                    turma.status === "open"
                      ? "Encerrar esta turma? Participantes pendentes não poderão continuar até a reabertura."
                      : "Reabrir esta turma?",
                  )
                )
                  void run(async () => {
                    await request(
                      "/api/turmas/" + turma.id,
                      {
                        status: turma.status === "open" ? "closed" : "open",
                        confirm: true,
                      },
                      "PATCH",
                    )
                    await load()
                  })
              }}
            >
              {turma.status === "open" ? "Encerrar turma" : "Reabrir turma"}
            </button>
          </div>
          {panel === "qr" && (
            <section className="my-4 rounded-2xl bg-white p-5">
              <h3 className="mb-3 font-bold">{turma.name}</h3>
              <label className="block text-sm">
                Endereço público do sistema
                <input
                  className="my-2 w-full rounded-lg border p-3"
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  type="url"
                />
              </label>
              <p className="mb-4 text-sm">
                No celular, use o IP do computador na mesma rede ou o domínio
                publicado. localhost funciona apenas neste computador.
              </p>
              <div ref={qr} className="mx-auto w-fit">
                <QRCodeSVG
                  value={url}
                  size={224}
                  marginSize={4}
                  title={"Participar: " + turma.name}
                />
              </div>
              <p className="my-4 break-all text-sm">{url}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  className={button}
                  onClick={() =>
                    void run(async () => {
                      await navigator.clipboard.writeText(url)
                      setMessage("Link copiado.")
                    })
                  }
                >
                  Copiar link
                </button>
                <button className={button} onClick={downloadQR}>
                  Baixar QR Code
                </button>
              </div>
            </section>
          )}
          {panel === "ranking" && (
            <section className="my-4 rounded-2xl bg-white p-4">
              <h3 className="text-lg font-bold">
                Inscritos e ranking · {turma.name}
              </h3>
              <p className="mb-4 text-sm">
                Atualização automática a cada 5 segundos. Empates compartilham
                posição.
              </p>
              {turma.demo && (
                <p className="mb-3 text-amber-900">
                  Demonstração: estes registros não entram nos relatórios
                  institucionais.
                </p>
              )}
              <Exports path={"turmas/" + turma.id} />
              {report ? (
                <>
                  <p className="my-4">
                    {report.stats.participants} inscritos ·{" "}
                    {report.stats.completed} concluídos · média de acertos{" "}
                    {report.stats.averageCorrect.toFixed(1)} · média{" "}
                    {report.stats.averageXP.toFixed(1)} XP
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <caption className="sr-only">
                        Participantes da turma
                      </caption>
                      <thead>
                        <tr>
                          {[
                            "Posição",
                            "Participante",
                            "Acertos",
                            "%",
                            "XP",
                            "Situação",
                          ].map((h) => (
                            <th className="p-2" key={h} scope="col">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {report.rows.map((r) => (
                          <tr key={r.id} className="border-t">
                            <td className="p-2">{r.position ?? "—"}</td>
                            <th scope="row" className="p-2">
                              {r.name}
                            </th>
                            <td className="p-2">
                              {r.status === "completed"
                                ? `${r.correct}/${r.total}`
                                : "—"}
                            </td>
                            <td className="p-2">{r.percent ?? "—"}</td>
                            <td className="p-2">
                              {r.status === "completed" ? r.xp : "—"}
                            </td>
                            <td className="p-2">
                              {r.status === "completed"
                                ? "Concluído"
                                : "Pendente"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {!report.rows.length && <p>Aguardando inscrições.</p>}
                </>
              ) : (
                <p className="mt-4">Carregando…</p>
              )}
            </section>
          )}
        </>
      )}
      <details className="mt-5">
        <summary className="cursor-pointer font-bold">
          Relatório consolidado do quiz
        </summary>
        <p className="my-3 text-sm">
          Uma linha por participação; dados demonstrativos excluídos.
        </p>
        <Exports path={"quizzes/" + quiz.id} />
      </details>
      {message && (
        <p role="status" className="mt-3">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-red-700">
          {error}
        </p>
      )}
    </article>
  )
}
export function PublishedQuizzes() {
  const [quizzes, setQuizzes] = useState<Quiz[]>([])
  const [error, setError] = useState("")
  const load = () => {
    request<Quiz[]>("/api/quizzes?archived=true")
      .then(setQuizzes)
      .catch((e) => setError(e.message))
  }
  useEffect(load, [])
  return (
    <main className="min-h-screen bg-cldf-bg p-5 font-body">
      <div className="mx-auto max-w-4xl">
        <header className="mb-6 flex items-center justify-between">
          <Link to="/admin">← Painel administrativo</Link>
          <Logout role="admin" />
        </header>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h1 className="font-display text-3xl font-black text-cldf-blue">
            Quizzes publicados
          </h1>
          <Link to="/admin/quizzes/novo" className={button}>
            Criar novo quiz
          </Link>
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="space-y-5">
          {quizzes.map((q, i) => (
            <QuizCard key={q.id} quiz={q} index={i} reload={load} />
          ))}
        </div>
      </div>
    </main>
  )
}

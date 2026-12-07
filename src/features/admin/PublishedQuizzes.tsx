import { QuizAccordion } from "./QuizAccordion"
import { JourneyRanking } from "./JourneyRanking"
import { useEffect, useRef, useState } from "react"
import { Link } from "react-router"
import { QRCodeSVG } from "qrcode.react"
import { request } from "../quiz/api"
import { Header } from "../../components/Header"
type Quiz = { modo: "evento" | "jornada"; turmasCount: number; journeyCount: number; id: string; title: string; theme: string; version: number; archivedAt: string | null }
type Turma = { date: string | null; participants: number;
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
  "rounded-xl border border-blue-200 bg-white px-3 py-2 font-bold text-cldf-blue disabled:opacity-50"
function QuizCard({
  quiz,
  index,
  reload, initialTurma = "", journey = false, onNewTurma,
}: {
  onNewTurma: () => void
  journey?: boolean
  initialTurma?: string
  quiz: Quiz
  index: number
  reload: () => void
}) {
  const [turmas, setTurmas] = useState<Turma[]>([])
  const [selected, setSelected] = useState(initialTurma)
  const [report, setReport] = useState<Report>()
  const [panel, setPanel] = useState(initialTurma ? "qr" : "")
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
    if (!journey) load().catch((e) => setError(e.message))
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
          setTurmas(current => current.map(t => t.id === selected ? {...t, participants: data.stats.participants} : t))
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
            {quiz.archivedAt && ' · Arquivado (histórico preservado)'}
          </p>
        </div>
        {!quiz.archivedAt && <div className="flex gap-2">
          {!journey && <button className={button} onClick={onNewTurma}>Nova Turma</button>}
          <Link className={button} to={"/admin/quizzes/" + quiz.id + "/editar"}>
            Editar Quiz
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
            Excluir Quiz
          </button>
        </div>}
      </div>
      {journey ? <JourneyRanking id={quiz.id} /> : <>
      <ul className="my-4 space-y-3">{turmas.map(t => <li key={t.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><strong>{t.name}</strong><p>{t.date ? new Date(t.date).toLocaleString('pt-BR') : 'Data não registrada'} · {t.participants} participantes</p><div className="flex flex-wrap gap-2"><button className={button} onClick={() => { setSelected(t.id); setPanel('qr') }}>QR Code</button><button className={button} onClick={() => { setSelected(t.id); setPanel('ranking') }}>Ranking da turma</button><button className={button} onClick={() => { const name = prompt('Nome da turma', t.name); if(name?.trim()) void run(async () => { await request('/api/turmas/' + t.id, {name}, 'PATCH'); await load(); reload() }) }}>Editar turma</button><button className={button} onClick={() => { if(confirm('Excluir esta turma e suas respostas definitivamente?')) void run(async () => { await request('/api/turmas/' + t.id, undefined, 'DELETE'); setSelected(''); setPanel(''); await load(); reload() }) }}>Excluir turma</button></div></li>)}</ul>
      {turma && (
        <>
          <div className="my-4 flex flex-wrap gap-2">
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
      </>}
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
  const [createdId, setCreatedId] = useState("")
  const [mode, setMode] = useState<'evento' | 'jornada'>('evento')
  const [linkQuiz, setLinkQuiz] = useState('')
  const [newTurma, setNewTurma] = useState(false)
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(false)
  const [quizzes, setQuizzes] = useState<Quiz[]>([])
  const [error, setError] = useState("")
  const load = () => {
    request<Quiz[]>("/api/quizzes?archived=true")
      .then(setQuizzes)
      .catch((e) => setError(e.message))
  }
  useEffect(load, [])
  return (
    <div className="min-h-screen bg-cldf-bg font-body">
      <Header role="admin" />
      <main className="mx-auto max-w-4xl px-5 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h1 className="font-display text-3xl font-black text-cldf-blue">
            Quizzes publicados
          </h1>
          <Link to="/admin/quizzes/novo" className={button}>
            Criar novo quiz
          </Link>
        </div>
        <nav aria-label="Modo dos quizzes" className="mb-5 flex gap-3">{(['evento', 'jornada'] as const).map(m => <button key={m} aria-pressed={mode === m} className={'rounded-full px-6 py-3 font-bold ' + (mode === m ? 'bg-cldf-blue text-white' : 'bg-white text-cldf-blue')} onClick={() => { setMode(m) }}>{m === 'evento' ? 'Evento' : 'Jornada'}</button>)}</nav>
        {mode === 'evento' && <button className="mb-5 rounded-xl bg-cldf-blue p-4 font-bold text-white" onClick={() => setNewTurma(!newTurma)}>Nova Turma / Vincular Quiz</button>}
        {mode === 'evento' && newTurma && <form className="mb-5 space-y-3 rounded-2xl bg-white p-5" onSubmit={async e => { e.preventDefault(); const form = e.currentTarget; const data = Object.fromEntries(new FormData(form)); setBusy(true); setError(''); try { const created = await request<{id: string}>('/api/quizzes/' + linkQuiz + '/turmas', data); setCreatedId(created.id); setRevision(v => v + 1); load(); setMode('evento'); setNewTurma(false) } catch(e) { setError((e as Error).message) } finally { setBusy(false) } }}><label className="block">Quiz<select aria-label="Quiz" required className="block w-full rounded-xl border p-3" value={linkQuiz} onChange={e => setLinkQuiz(e.target.value)}><option value="">Escolha qualquer quiz</option>{quizzes.filter(q => !q.archivedAt).map(q => <option key={q.id} value={q.id}>{q.title} ({q.modo})</option>)}</select></label><label className="block">Nome da turma/palestra<input className="block w-full rounded-xl border p-3" name="name" required maxLength={100} /></label><button disabled={busy} className={button}>Criar turma</button></form>}
        {error && <p role="alert">{error}</p>}
        <div className="space-y-5">
          {quizzes.filter(q => mode === 'jornada' ? q.modo === 'jornada' : q.modo === 'evento' || q.turmasCount > 0).map((q, i) => <QuizAccordion key={q.id + mode + revision} title={q.title} theme={q.theme} badge={mode === 'evento' ? `${q.turmasCount} ${q.turmasCount === 1 ? 'turma' : 'turmas'}` : `${q.journeyCount} participações`} initialOpen={mode === 'evento' && q.id === linkQuiz && !!createdId}><QuizCard quiz={q} index={i} reload={load} journey={mode === 'jornada'} onNewTurma={() => {setLinkQuiz(q.id);setNewTurma(true); window.scrollTo({top:0,behavior:'smooth'})}} initialTurma={q.id === linkQuiz ? createdId : undefined} /></QuizAccordion>)}
        </div>
      </main>
    </div>
  )
}

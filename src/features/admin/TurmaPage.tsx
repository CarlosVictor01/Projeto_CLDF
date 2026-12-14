import { formatDuration, type Duration } from "../quiz/duration"
import { useEffect, useState } from "react"
import { useParams } from "react-router"
import { AdminBackLink } from "./AdminBackLink"
import { Header } from "../../components/Header"
import { request } from "../quiz/api"
import { AccessQR } from "./AccessQR"
import { EmptyState } from "./ListFeedback"

type Row = Duration & {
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
  turma: { id: string; title: string; name: string; code: string; demo: boolean }
  rows: Row[]
  stats: {
    participants: number
    completed: number
    averageCorrect: number
    averageXP: number
  }
}

const podium = ["bg-amber-100 text-amber-900", "bg-slate-200 text-slate-800", "bg-orange-100 text-orange-900"]

export default function TurmaPage({ ranking = false }: { ranking?: boolean }) {
  const { turmaId } = useParams()
  const [data, setData] = useState<Report>()
  const [error, setError] = useState("")
  useEffect(() => {
    let active = true
    let timer: number | undefined
    setData(undefined)
    async function refresh() {
      try {
        const result = await request<Report>("/api/turmas/" + turmaId + "/participantes")
        if (active) { setData(result); setError("") }
      } catch (e) { if (active) setError((e as Error).message) }
      if (active && ranking) timer = window.setTimeout(refresh, 5000)
    }
    void refresh()
    return () => { active = false; clearTimeout(timer) }
  }, [turmaId, ranking])
  const turma = data?.turma
  return <div className="min-h-screen bg-cldf-bg font-body text-slate-800">
    <Header role="admin" />
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-6">
      <AdminBackLink toQuizzes />
      {error && <p role="alert">{error}</p>}
      {!error && !data && <p role="status">Carregando…</p>}
      {data && turma && (ranking ? <>
        <section className="space-y-2 break-words rounded-3xl bg-white p-6">
          <h1 className="text-2xl font-black text-cldf-blue">Ranking da turma · {turma.name}</h1>
          <h2 className="text-lg font-bold">{turma.title}</h2>
          <p className="break-all text-sm">Código da turma: {turma.code}</p>
          <div className="grid gap-3 pt-3 sm:grid-cols-3">
            {[["Participantes",data.stats.participants],["Concluíram",data.stats.completed],["Média de acertos",data.stats.averageCorrect.toLocaleString("pt-BR",{maximumFractionDigits:2})]].map(([title,value]) =>
              <div key={title} className="rounded-xl bg-sky-50 p-4"><p>{title}</p><strong className="text-2xl text-cldf-blue">{value}</strong></div>)}
          </div>
          <p className="text-sm text-slate-600">Atualização a cada 5 segundos. Desempate por menor tempo e depois pela conclusão mais antiga.</p>
          {turma.demo && <p>Demonstração sem inclusão nos relatórios.</p>}
        </section>
        {!data.stats.completed && <EmptyState>Ninguém concluiu o quiz ainda. Compartilhe o QR Code com a turma para começar.</EmptyState>}
        {data.rows.length > 0 && <div className="overflow-x-auto rounded-2xl bg-white p-3">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Classificação e inscrições da turma</caption>
            <thead><tr>{["Posição","Participante","Acertos","%","XP","Tempo"].map(h => <th key={h} scope="col" className="p-3">{h}</th>)}</tr></thead>
            <tbody>{data.rows.map(r => <tr key={r.id} className="border-t border-slate-100">
              <td className="p-3">{r.position ? <span className={"rounded-full px-3 py-1 font-bold " + (podium[r.position-1] || "")}>{r.position}º</span> : "Pendente"}</td>
              <th className="p-3" scope="row">{r.name}</th>
              <td className="p-3">{r.position ? r.correct + "/" + r.total : "—"}</td>
              <td className="p-3">{r.percent === null ? "—" : r.percent + "%"}</td>
              <td className="p-3 font-bold">{r.position ? r.xp : "—"}</td>
              <td className="whitespace-nowrap p-3 tabular-nums" title={r.tempoMs == null ? undefined : r.tempoMs + " ms"}>{r.position ? formatDuration(r) : "—"}</td>
            </tr>)}</tbody>
          </table>
        </div>}
      </> : <AccessQR kind="turma" id={turma.id} title={turma.title + " / " + turma.name} code={turma.code} />)}
    </main>
  </div>
}

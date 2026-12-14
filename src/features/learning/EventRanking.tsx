import { useEffect, useRef, useState } from "react"
import { request } from "../quiz/api"
import { formatDuration, type Duration } from "../quiz/duration"

type Result = Duration & {
  participanteId: string
  nome: string
  posicao: number
  acertos: number
  totalQuestoes: number
  isCurrentUser: boolean
}

type Ranking = {
  turmaId: string
  turmaNome: string
  quizTitulo: string
  status: "ativa" | "encerrada"
  totalParticipantes: number
  minhaPosicao: number | null
  ranking: Result[]
}

const medals = ["🥇", "🥈", "🥉"]

export function EventRanking({ turmaId, onBack }: { turmaId: string; onBack: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [data, setData] = useState<Ranking>()
  const [error, setError] = useState("")

  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    let active = true
    request<Ranking>("/api/participante/turmas/" + encodeURIComponent(turmaId) + "/ranking")
      .then(result => { if (active) setData(result) })
      .catch(e => {
        if (active) setError(e instanceof TypeError ? "Confira sua conexão e tente novamente." : e.message)
      })
    return () => {
      active = false
      el.close()
    }
  }, [turmaId])

  const mine = data?.ranking.find(row => row.isCurrentUser)
  return (
    <dialog ref={dialog} aria-labelledby="ranking-title" onCancel={onBack}
      onClick={e => { if (e.target === e.currentTarget) onBack() }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overscroll-contain rounded-2xl bg-white text-slate-900 shadow-xl backdrop:bg-slate-900/50 backdrop:backdrop-blur-sm">
      <div className="sticky top-0 border-b border-slate-100 bg-white px-4 py-2">
        <button className="py-2 font-bold text-cldf-blue" onClick={onBack}>← Voltar para Progresso</button>
      </div>
      <div className="space-y-4 p-4 sm:p-6">
        <h2 id="ranking-title" className="text-xl font-bold text-cldf-blue">Ranking da turma</h2>
        {error && <p role="alert" className="rounded-xl bg-amber-50 p-4 text-amber-900">{error}</p>}
        {!error && !data && <p role="status">Carregando ranking…</p>}
        {data && <>
          <div className="break-words">
            <h3 className="font-bold">{data.quizTitulo}</h3>
            <p>{data.turmaNome}</p>
            <p className="mt-1 text-sm text-slate-600">
              {data.status === "ativa" ? "Em andamento" : "Encerrada"} · {data.totalParticipantes} {data.totalParticipantes === 1 ? "participante" : "participantes"}
            </p>
          </div>
          {mine ? <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sky-950">
            <p className="font-bold">Sua colocação: {data.minhaPosicao}º lugar de {data.totalParticipantes}</p>
            <p>{mine.acertos}/{mine.totalQuestoes} acertos · Tempo: {formatDuration(mine)}</p>
          </div> : <p className="rounded-xl bg-slate-50 p-3">Sua participação ainda não tem resultado final.</p>}
          {!data.ranking.length && <p>Ninguém concluiu o quiz nesta turma ainda.</p>}
          <ol aria-label="Classificação" className="space-y-2">
            {data.ranking.map(row => (
              <li key={row.participanteId} className={"flex items-center gap-3 rounded-xl border p-3 " +
                (row.isCurrentUser ? "border-sky-300 bg-sky-50" : "border-slate-200")}>
                <span className="flex min-w-10 flex-col items-center font-bold">
                  <span aria-hidden="true" className="text-xl">{medals[row.posicao - 1]}</span>
                  {row.posicao}º
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="break-words">{row.nome}</strong>
                    {row.isCurrentUser && <span className="rounded-full bg-sky-700 px-2 py-1 text-xs font-bold text-white">Você</span>}
                  </div>
                  <p className="text-sm text-slate-600">{row.acertos}/{row.totalQuestoes} acertos · {formatDuration(row)}</p>
                </div>
              </li>
            ))}
          </ol>
        </>}
      </div>
    </dialog>
  )
}

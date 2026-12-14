import { formatDuration } from "../quiz/duration"
import { useTrails } from "./JourneySelector"
import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router"
import { Header } from "../../components/Header"
import { request } from "../quiz/api"
import { BottomNav } from "./BottomNav"
import { EventRanking } from "./EventRanking"
import { JourneyMap, type JourneyStage } from "./JourneyMap"
type Profile = {
  name: string
  xp: number
  level: string
  levelIndex: number
  minimum: number
  next: number | null
  badges: { name: string; unlocked: boolean }[]
  history: {
    id: string
    title: string
    turma: string
    turmaId: string | null
    modo: "evento" | "jornada"
    status: string
    correct: number
    total: number
    xp: number
    tempoMs?: number
    tempoSegundos?: number
    xpEarned?: number
    completedAt: string | null
    demo: boolean
  }[]
  available: JourneyStage[]
}
export default function ParticipantHome({
  page = "Início",
}: {
  page?: string
}) {
  const [profile, setProfile] = useState<Profile>()
  const [rankingId, setRankingId] = useState<string | null>(null)
  const navigate = useNavigate()
  const [code, setCode] = useState("")
  const [eventError, setEventError] = useState("")
  const [checking, setChecking] = useState(false)

  async function accessEvent() {
    const key = code.trim().toUpperCase()
    if (!key || key === "." || key === "..") {
      setEventError("Informe um código de turma válido.")
      return
    }
    const encoded = encodeURIComponent(key)
    setChecking(true)
    setEventError("")
    try {
      const turma = await request<{ status: string }>("/api/acesso/" + encoded)
      if (turma.status !== "open") {
        setEventError("Esta turma está encerrada ou inativa.")
        return
      }
      await navigate("/participar/" + encoded)
    } catch (error) {
      setEventError(error instanceof Error ? error.message : "Não foi possível consultar a turma.")
    } finally {
      setChecking(false)
    }
  }
  const [error, setError] = useState("")
  useEffect(() => {
    request<Profile>("/api/me/progresso")
      .then(setProfile)
      .catch((e) => setError(e.message))
  }, [page])
  const { selected, selector } = useTrails(page === "Jornada")
  const stages = (page === "Jornada" ? selected?.stages : profile?.available) ?? []
  const totalEtapas = stages.length
  const etapasConcluidas = stages.filter(s => s.status === "completed").length
  const percentualEtapas = totalEtapas > 0
    ? Math.min(100, Math.round((etapasConcluidas / totalEtapas) * 100))
    : 0
  const percentualNivel = profile?.next
    ? Math.max(0, Math.min(100, Math.round(
        ((profile.xp - profile.minimum) / (profile.next - profile.minimum)) * 100,
      )))
    : 100
  return (
    <div className="min-h-screen bg-slate-50 font-body text-slate-800">
      <Header role="participante" />
      <main className="mx-auto max-w-3xl space-y-5 px-5 pt-5 pb-[calc(6rem+env(safe-area-inset-bottom))]">
        <div className="py-3"><p className="text-sm font-semibold text-slate-600">Educação para a Cidadania</p><h1 className="mt-2 font-display text-3xl font-black text-slate-900">{page === 'Início' ? `Olá${profile ? ', ' + profile.name : ''}!` : page}</h1></div>
        {error && <p role="alert">{error}</p>}
        {!profile && !error && <p role="status">Carregando seu progresso…</p>}
        {profile && (
          <>
            {page === "Jornada" && selector}
            {(page === "Início" || page === "Jornada") && <section className="rounded-3xl border-2 border-amber-300 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-4">
                <div
                  className="grid size-20 shrink-0 place-items-center rounded-full bg-blue-50 text-5xl"
                  aria-hidden
                >
                  {["🌱", "⭐", "🛡️", "🏆"][profile.levelIndex]}
                </div>
                <div>
                  <p className="text-sm font-bold text-cldf-blue">
                    NÍVEL {profile.levelIndex + 1}
                  </p>
                  <h2 className="font-display text-xl font-black text-cldf-blue">
                    {profile.level}
                  </h2>
                  <p>{profile.xp} XP acumulados</p>
                </div>
              </div>
              <div className="mt-5 rounded-2xl bg-blue-50 p-4">
                <h3 className="text-sm font-bold text-cldf-blue">XP do nível</h3>
                <div
                  role="progressbar"
                  aria-label="Evolução de XP para o próximo nível"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percentualNivel}
                  className="my-3 h-2 overflow-hidden rounded-full bg-blue-100"
                >
                  <div className="h-full rounded-full bg-cldf-blue" style={{ width: `${percentualNivel}%` }} />
                </div>
                <p className="text-sm text-slate-700">
                  {profile.next
                    ? `Faltam ${Math.max(0, profile.next - profile.xp)} XP para o próximo nível.`
                    : "Você alcançou o nível máximo!"}
                </p>
              </div>
              {totalEtapas > 0 && <div className="mt-5 border-t border-slate-200 pt-5">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-bold text-emerald-800">Etapas da Jornada</h3>
                  <span className="font-bold text-emerald-800">{percentualEtapas}%</span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Etapas da Jornada concluídas com 100%"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percentualEtapas}
                  aria-valuetext={`${etapasConcluidas} de ${totalEtapas} etapas concluídas — ${percentualEtapas}%`}
                  className="my-3 h-3 overflow-hidden rounded-full bg-emerald-100"
                >
                  <div className="h-full rounded-full bg-emerald-600" style={{ width: `${percentualEtapas}%` }} />
                </div>
                <p className="text-sm font-semibold">{etapasConcluidas} de {totalEtapas} etapas da Jornada concluídas com 100%.</p>
              </div>}
            </section>}
            {page === "Progresso" && (
              <section className="rounded-3xl bg-white p-6">
                <h2 className="mb-4 font-display text-xl font-black text-cldf-blue">
                  Suas conquistas
                </h2>
                <ul className="grid gap-3 sm:grid-cols-3">
                  {profile.badges.map((b) => (
                    <li
                      key={b.name}
                      className={
                        "rounded-xl border p-4 " +
                        (b.unlocked
                          ? "border-amber-300 bg-amber-50"
                          : "border-slate-200 text-slate-600")
                      }
                    >
                      {b.unlocked ? "🏅" : "🔒"} {b.name}
                      <span className="block text-xs">
                        {b.unlocked ? "Desbloqueada" : "Ainda não conquistada"}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {page === "Jornada" && (!selected ? <p>Carregando trilha…</p> : totalEtapas
              ? <JourneyMap stages={stages} />
              : <p role="status" className="rounded-2xl border border-sky-200 bg-sky-50 p-6 text-center leading-relaxed text-sky-950">
                  Esta jornada ainda está sendo preparada pelo organizador. Em breve os quizzes estarão disponíveis aqui.
                </p>)}
            {page === "Início" && <>
              <section className="rounded-3xl border border-blue-200 bg-white p-6 shadow-sm">
                <h2 className="text-xl font-bold text-cldf-blue">Continuar Jornada</h2>
                <p className="my-3">{profile.available.find(s => s.status === 'current')?.title || (profile.available.length ? 'Jornada Cidadã Concluída! Revise suas conquistas.' : 'Novas etapas estarão disponíveis em breve.')}</p>
                <Link to="/jornada" className="block rounded-xl bg-cldf-blue p-4 text-center font-bold text-white">Abrir minha trilha</Link>
              </section>
            </>}
            {(page === "Evento" || page === "Início") && <>
              <section className="rounded-3xl bg-white p-6">
                <h2 className="text-xl font-bold text-cldf-blue">Participar de Evento Presencial</h2>
                <p className="my-3 text-slate-600">Escaneie o QR Code apresentado pela equipe com a câmera do celular ou informe o código da turma.</p>
                <form className="flex flex-wrap gap-3" onSubmit={e => { e.preventDefault(); void accessEvent() }}>
                  <label className="min-w-0 flex-1">Código da turma
                    <input required value={code} disabled={checking} autoCapitalize="characters" spellCheck={false}
                      onChange={e => { setCode(e.target.value.toUpperCase()); setEventError("") }}
                      className="mt-1 w-full rounded-xl border border-slate-300 p-3 uppercase" />
                  </label>
                  <button disabled={checking} className="self-end rounded-xl bg-cldf-blue p-3 font-bold text-white">Acessar evento</button>
                </form>
                {eventError && <p role="alert" className="mt-2 text-sm font-semibold text-rose-800">{eventError}</p>}
              </section>
            </>}
            {page === "Início" && <section aria-labelledby="how-title" className="rounded-3xl bg-white p-6 shadow-sm">
              <h2 id="how-title" className="text-xl font-bold text-cldf-blue">Como funciona</h2>
              <ol className="mt-4 grid gap-3 sm:grid-cols-2">
                {[
                  ["Escolha o modo", "Participe das trilhas na aba Jornada ou entre em um Evento ao vivo usando o código ou QR Code."],
                  ["Responda às perguntas", "Escolha uma alternativa e confirme a resposta para ver se acertou."],
                  ["Avance na Jornada", "Acerte 100% para liberar a próxima etapa. Você pode tentar novamente para melhorar seu resultado."],
                  ["Acompanhe seu progresso", "Cada novo acerto vale 16 XP. Veja suas conquistas e seu histórico na aba Progresso."],
                ].map(([title, description], index) => (
                  <li key={title} className="rounded-2xl bg-slate-50 p-4">
                    <h3 className="flex items-center gap-2 font-bold text-slate-900">
                      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-cldf-blue text-sm text-white">{index + 1}</span>
                      {title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
                  </li>
                ))}
              </ol>
            </section>}
            {page === "Progresso" && (
              <section className="rounded-3xl bg-white p-6">
                <h2 className="mb-4 font-display text-xl font-black text-cldf-blue">
                  Histórico de participações
                </h2>
                <p className="mb-4">
                  {
                    profile.history.filter(
                      (p) => p.status === "completed" && !p.demo,
                    ).length
                  }{" "}
                  participações concluídas
                </p>
                {!profile.history.length && (
                  <p>Sua primeira conquista começa com um quiz.</p>
                )}
                <ul className="space-y-4">
                  {profile.history.map((p) => (
                    <li key={p.id} className="border-b border-slate-100 pb-4">
                      <strong>{p.title}</strong>
                      <p>
                        {p.turma}
                        {p.demo ? " · Demonstração (sem XP no perfil)" : ""}
                      </p>
                      <p>
                        {p.status === "completed"
                          ? `${p.correct}/${p.total} acertos · ${p.xpEarned ?? p.xp} XP ganhos · Tempo: ${formatDuration(p)} · ${
                              p.completedAt
                                ? new Date(p.completedAt).toLocaleString(
                                    "pt-BR",
                                  )
                                : "Data não registrada"
                            }`
                          : "Em andamento"}
                      </p>
                      {p.modo === "evento" && p.turmaId && (
                        <button type="button" aria-haspopup="dialog" onClick={() => setRankingId(p.turmaId)}
                          className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-700 transition hover:bg-sky-100">
                          <span aria-hidden="true">🏆</span> Ver ranking
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
                {rankingId && <EventRanking turmaId={rankingId} onBack={() => setRankingId(null)} />}
              </section>
            )}
          </>
        )}
      </main>
      <BottomNav />
    </div>
  )
}

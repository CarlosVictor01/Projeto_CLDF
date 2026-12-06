import { useEffect, useState } from "react"
import { Link } from "react-router"
import CLDFLogo from "../../components/CLDFLogo"
import { Logout } from "../auth/Login"
import { request } from "../quiz/api"
import { BottomNav } from "./BottomNav"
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
    status: string
    correct: number
    total: number
    xp: number
    completedAt: string | null
    demo: boolean
  }[]
  available: {
    id: string
    code: string
    title: string
    name: string
    theme: string
    status: string
  }[]
}
export default function ParticipantHome({
  page = "Início",
}: {
  page?: string
}) {
  const [profile, setProfile] = useState<Profile>()
  const [error, setError] = useState("")
  useEffect(() => {
    request<Profile>("/api/me/progresso")
      .then(setProfile)
      .catch((e) => setError(e.message))
  }, [page])
  return (
    <div className="min-h-screen bg-cldf-bg font-body text-slate-800">
      <header className="bg-gradient-to-br from-cldf-blue-dark to-cldf-blue-mid p-5 text-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <CLDFLogo />
          <Logout role="participante" />
        </div>
        <div className="mx-auto max-w-3xl py-6">
          <p>Educação para a Cidadania</p>
          <h1 className="font-display text-3xl font-black">
            {page === "Início"
              ? `Olá${profile ? ", " + profile.name : ""}!`
              : page}
          </h1>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-5 p-5">
        {error && <p role="alert">{error}</p>}
        {!profile && !error && <p role="status">Carregando seu progresso…</p>}
        {profile && (
          <>
            <section className="rounded-3xl border-2 border-amber-300 bg-white p-6 shadow-sm">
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
              {profile.next ? (
                <>
                  <progress
                    aria-label="Evolução para o próximo nível"
                    className="mt-5 w-full accent-amber-500"
                    value={profile.xp - profile.minimum}
                    max={profile.next - profile.minimum}
                  />
                  <p className="text-sm">
                    Faltam {profile.next - profile.xp} XP para o próximo nível.
                  </p>
                </>
              ) : (
                <p className="mt-4 font-bold">Você alcançou o nível máximo!</p>
              )}
            </section>
            {page !== "Jornada" && (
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
            {page !== "Progresso" && (
              <section>
                <h2 className="mb-4 font-display text-xl font-black text-cldf-blue">
                  Sua jornada · turmas disponíveis
                </h2>
                {!profile.available.length && (
                  <p>
                    Nenhuma turma aberta. Acesse o QR Code fornecido pela
                    equipe.
                  </p>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  {profile.available.map((t) => (
                    <article
                      key={t.id}
                      className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm"
                    >
                      <p className="text-xs font-bold text-cldf-blue">
                        {t.theme}
                      </p>
                      <h3 className="my-2 font-display text-lg font-black">
                        {t.title}
                      </h3>
                      <p>{t.name}</p>
                      <Link
                        className="mt-4 block rounded-xl bg-cldf-blue p-3 text-center font-bold text-white"
                        to={"/participar/" + t.code}
                      >
                        {t.status === "completed"
                          ? "Ver resultado"
                          : t.status === "available"
                            ? "Participar"
                            : "Continuar"}
                      </Link>
                    </article>
                  ))}
                </div>
              </section>
            )}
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
                  turmas concluídas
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
                          ? `${p.correct}/${p.total} acertos · ${p.xp} XP · ${
                              p.completedAt
                                ? new Date(p.completedAt).toLocaleString(
                                    "pt-BR",
                                  )
                                : "Data não registrada"
                            }`
                          : "Em andamento"}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </main>
      <BottomNav />
    </div>
  )
}

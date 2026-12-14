import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { prepareEvents, type Database } from "../server/events"
import type { Quiz, State } from "../server/model"
import { milliseconds } from "../src/features/quiz/duration"
import { refreshJourneyRecords, syncJourneys } from "../server/journey"

function fromLegacy(legacy: Database) {
  prepareEvents(legacy)
  const state: State = {
    administradores: [],
    jornadas: [],
    quizzes: [],
    turmas: [],
    participantes: (legacy.accounts || []).map((a) => ({
      ...a,
      jornadasDesbloqueadas: [],
      createdAt: null,
    })),
    respostas: [],
  }
  for (const old of legacy.quizzes) {
    if (old.title.trim().toLowerCase() === "teste") continue
    const quiz: Quiz = {
      modo: "jornada",
      id: old.id,
      title: old.title,
      theme: old.title,
      description: "",
      version: 1,
      questions: old.questions.map((q, i) => ({
        ...q,
        id: "q" + (i + 1),
        explanation: "",
      })),
      createdAt: null,
      updatedAt: null,
      archivedAt: null,
    }
    state.quizzes.push(quiz)
    for (const event of old.events || []) {
      const demo = event.id === "de010001-a001-4000-8000-000000000001"
      if (demo || event.name.trim().toLowerCase() === "teste") continue
      const journey = event.name.trim().toLowerCase() === "jornada"
      if (!journey)
        state.turmas.push({
          id: event.id,
          quizId: quiz.id,
          code: event.id,
          name: event.name,
          date: null,
          status: "open",
          snapshot: structuredClone(quiz),
          createdAt: null,
          closedAt: null,
          demo,
        })
      for (const member of event.members) {
        const attempt = event.attempts.find(
          (a) => a.participantId === member.id,
        )
        const answers = attempt
          ? attempt.answers.map((selected, i) => ({
              questionId: quiz.questions[i]?.id || "legacy-" + i,
              selected,
              correct: selected === quiz.questions[i]?.correct,
              answeredAt: null,
            }))
          : []
        const correct = answers.filter((a) => a.correct).length
        state.respostas.push({
          id: "legacy-" + event.id + "-" + member.id,
          participantId: member.id,
          name: member.name,
          quizId: quiz.id,
          turmaId: journey ? null : event.id,
          ...(journey ? { snapshot: structuredClone(quiz) } : {}),
          enrolledAt: null,
          startedAt: null,
          completedAt: null,
          status: attempt ? "completed" : "enrolled",
          answers,
          correct,
          total: quiz.questions.length,
          xp: attempt ? correct * 16 : 0,
          demo: demo || member.id.startsWith("demo-"),
        })
      }
    }
  }

  return state
}

export function readSource(directory: string, demo = false): State {
  if (existsSync(join(directory, "transaction.json")))
    throw Error("Transação JSON pendente. Recupere a base antes de importar.")
  const read = (key: string) => {
    const file = join(directory, key + ".json")
    return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : undefined
  }
  const quizzes = read("quizzes")
  const state: State =
    quizzes?.quizzes || demo
      ? fromLegacy(quizzes ?? { quizzes: [] })
      : Object.fromEntries(
          [
            "administradores",
            "participantes",
            "quizzes",
            "jornadas",
            "turmas",
            "respostas",
          ].map((key) => {
            const raw = read(key)
            const items = raw?.items ?? raw ?? []
            if (!Array.isArray(items)) throw Error("Formato inválido: " + key)
            return [key, items]
          }),
        ) as State
  for (const q of state.quizzes) {
    q.modo =
      String(q.modo ?? "")
        .trim()
        .toLowerCase() === "evento"
        ? "evento"
        : "jornada"
  }
  // Preserva a data dos quizzes arquivados antes da exclusão lógica.
  for (const q of state.quizzes) {
    if (!q.archivedAt && !q.excluido && !q.excluidoEm) continue
    const timestamp = q.excluidoEm || q.archivedAt || new Date().toISOString()
    if (
      !q.excluido ||
      q.excluidoEm !== timestamp ||
      q.archivedAt !== timestamp
    ) {
      Object.assign(q, {
        excluido: true,
        excluidoEm: timestamp,
        archivedAt: timestamp,
      })
    }
  }
  for (const j of state.jornadas) {
    if (!Array.isArray(j.quizIds)) j.quizIds = []
    if (j.excluidoEm) j.excluido = true
    if (j.excluido) j.ativa = false
  }
  syncJourneys(state)
  for (const p of state.participantes) p.jornadasDesbloqueadas ??= []
  const groups = new Map(state.turmas.map((t) => [t.id, t]))
  for (const p of state.respostas) {
    p.turmaId ||= null
    p.modo =
      p.turmaId ||
      p.modo === "evento" ||
      (p.turmaNome && p.turmaNome !== "Jornada")
        ? "evento"
        : "jornada"
    if (p.turmaId) p.turmaNome ??= groups.get(p.turmaId)?.name
    if (!Array.isArray(p.answers)) p.answers = []
    const ms = milliseconds(p)
    if (ms === null) {
      delete p.tempoMs
      delete p.tempoSegundos
    } else {
      p.tempoMs = ms
      p.tempoSegundos = Math.floor(ms / 1000)
    }
  }

  refreshJourneyRecords(state)
  return state
}

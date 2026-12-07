import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  existsSync,
  copyFileSync,
  unlinkSync,
} from "node:fs"
import { resolve, join } from "node:path"
import { randomUUID } from "node:crypto"
import { prepareEvents, type Database } from "./events"
import type { State, Quiz } from "./model"
import { refreshJourneyRecords } from './journey'

const keys = ["quizzes", "turmas", "participantes", "respostas"] as const
export class Store {
  readonly directory: string
  private state: State
  private queue: Promise<unknown> = Promise.resolve()
  constructor(directory = process.env.DATA_DIR || "./data") {
    this.directory = resolve(directory)
    mkdirSync(this.directory, { recursive: true })
    const pending = join(this.directory, 'transaction.json')
    if (existsSync(pending)) {
      const transaction = JSON.parse(readFileSync(pending, 'utf8')) as Partial<State>
      for (const key of keys) if (transaction[key]) this.write(key, {schemaVersion: 2, items: transaction[key]})
      unlinkSync(pending)
    }
    const marker = join(this.directory, "schema-v2.json")
    if (!existsSync(marker)) this.migrate()
    this.state = (Object.fromEntries(
      keys.map((key) => {
        const data = JSON.parse(
          readFileSync(join(this.directory, key + ".json"), "utf8"),
        )
        if (data.schemaVersion !== 2 || !Array.isArray(data.items))
          throw new Error("Arquivo de dados inválido: " + key)
        return [key, data.items]
      }),
    ) as State)
    for (const q of this.state.quizzes) q.modo = ((q.modo || "jornada").toLowerCase().trim() || "jornada") as Quiz["modo"]
    const previous = JSON.stringify(this.state.respostas)
    refreshJourneyRecords(this.state)
    if (previous !== JSON.stringify(this.state.respostas)) this.write('respostas', { schemaVersion: 2, items: this.state.respostas })
  }
  private write(key: string, value: unknown) {
    const file = join(this.directory, key + ".json")
    const temp = file + ".tmp"
    writeFileSync(temp, JSON.stringify(value, null, 2), { mode: 0o600 })
    renameSync(temp, file)
  }
  private migrate() {
    const source = join(this.directory, "quizzes.json")
    const backup = join(this.directory, "quizzes.legacy-backup.json")
    // A retained backup also makes an interrupted initial migration restartable.
    if (existsSync(source) && !existsSync(backup)) copyFileSync(source, backup)
    const legacy: Database = existsSync(backup)
      ? JSON.parse(readFileSync(backup, "utf8"))
      : { quizzes: [] }
    if (!Array.isArray(legacy.quizzes))
      throw new Error(
        "Migração interrompida: formato legado desconhecido. Restaure o backup.",
      )
    prepareEvents(legacy)
    const state: State = {
      quizzes: [],
      turmas: [],
      participantes: (legacy.accounts || []).map((a) => ({
        ...a,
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
        if (!journey) state.turmas.push({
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
            id: randomUUID(),
            participantId: member.id,
            name: member.name,
            quizId: quiz.id,
            turmaId: journey ? null : event.id,
            ...(journey ? {snapshot: structuredClone(quiz)} : {}),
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
    for (const key of keys)
      this.write(key, { schemaVersion: 2, items: state[key] })
    this.write("schema-v2", {
      schemaVersion: 2,
      migratedAt: new Date().toISOString(),
    })
  }
  read(): State {
    return structuredClone(this.state)
  }
  async changeMany<T>(changed: (keyof State)[], action: (state: State) => T): Promise<T> {
    const task = this.queue.then(() => {
      const draft = this.read(); const result = action(draft)
      this.write('transaction', Object.fromEntries(changed.map(k => [k, draft[k]])))
      for (const key of changed) this.write(key, {schemaVersion: 2, items: draft[key]})
      unlinkSync(join(this.directory, 'transaction.json'))
      this.state = draft; return result
    })
    this.queue = task.catch(() => {})
    return task
  }
  async change<K extends keyof State,
  T,>(key: K, action: (state: State) => T): Promise<T> {
    const task = this.queue.then(() => {
      const draft = this.read()
      const result = action(draft)
      this.write(key, { schemaVersion: 2, items: draft[key] })
      this.state = draft
      return result
    })
    this.queue = task.catch(() => {})
    return task
  }
}

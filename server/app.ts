import { qrPdf } from "./qrPdf"
import { filteredReport } from './reportFilters'
import { defaultId, isEvent, unlocked, journeyStages, refreshJourneyRecords, reportParticipations } from './journey'
import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express"
import { randomBytes, randomInt, randomUUID } from "node:crypto"
import { networkInterfaces } from "node:os"
import { resolve } from "node:path"
import { authenticate, registerAdmin, requireSession, RequestError } from "./auth"
import { Store } from "./storage"
import type { State, Quiz, Turma, Participation, Question } from "./model"
import { exportReport, ranked, statistics } from "./reports"

const now = () => new Date().toISOString()
function check(value: unknown, message: string): asserts value {
  if (!value) throw new RequestError(400, message)
}
function text(value: unknown, max = 200, optional = false): string {
  check(
    typeof value === "string" &&
      value.trim().length <= max &&
      (optional || value.trim().length),
    "Texto obrigatório ou acima do limite.",
  )
  return value.trim()
}
function find<T extends { id: string }>(items: T[], id: string): T {
  const item = items.find((x) => x.id === id)
  if (!item) throw new RequestError(404, "Registro não encontrado.")
  return item
}
function setDestination(state: State, quiz: Quiz, destination: unknown = defaultId) {
  // Clientes antigos omitem o destino. Só uma escolha vazia adia o vínculo.
  if (destination === defaultId) {
    delete quiz.restrito
    return
  }
  quiz.restrito = true
  if (destination === "" || destination === null) return
  check(typeof destination === "string", "Jornada inválida.")
  const target = find(state.jornadas, destination)
  check(!target.excluido && target.ativa, "Jornada inativa.")
  target.quizIds.push(quiz.id)
}
function inputQuiz(
  body: Record<string, unknown>,
): Pick<Quiz, "title" | "theme" | "description" | "questions" | "modo"> {
  check(
    Array.isArray(body.questions) &&
      body.questions.length > 0 &&
      body.questions.length <= 100,
    "Inclua entre 1 e 100 perguntas.",
  )
  check(body.modo === undefined || body.modo === "evento" || body.modo === "jornada", "Modo inválido.")
  const ids = new Set<string>()
  const questions: Question[] = body.questions.map((q) => {
    check(
      q &&
        Array.isArray(q.options) &&
        q.options.length >= 2 &&
        q.options.length <= 6,
      "Inclua entre 2 e 6 alternativas.",
    )
    check(
      Number.isInteger(q.correct) &&
        q.correct >= 0 &&
        q.correct < q.options.length,
      "Marque a resposta correta.",
    )
    const id = typeof q.id === "string" ? text(q.id, 80) : randomUUID()
    check(!ids.has(id), "Identificadores de perguntas duplicados.")
    ids.add(id)
    return {
      id,
      text: text(q.text, 4000),
      options: q.options.map((v: unknown) => text(v, 4000)),
      correct: q.correct,
      explanation: text(q.explanation || "", 4000, true),
    }
  })
  return {
    modo: body.modo === "jornada" ? "jornada" : "evento",
    title: text(body.title, 100),
    theme: text(typeof body.theme === "string" && body.theme.trim() ? body.theme : body.title, 100),
    description: text(body.description || "", 4000, true),
    questions,
  }
}
const turmaAlphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
const normalizeCode = (code: string) => code.trim().toUpperCase()

function newTurmaCode(state: State) {
  const used = new Set(state.turmas.flatMap(t => [normalizeCode(t.code), normalizeCode(t.id)]))
  let code: string
  do {
    code = Array.from({ length: 6 }, () => turmaAlphabet[randomInt(turmaAlphabet.length)]).join("")
  } while (used.has(code))
  return code
}

function turmaByCode(state: State, encoded = "") {
  let code: string
  try {
    code = normalizeCode(decodeURIComponent(encoded))
  } catch {
    throw new RequestError(400, "Código da turma inválido.")
  }
  const turma = state.turmas.find(t => normalizeCode(t.code) === code || normalizeCode(t.id) === code)
  if (!turma) throw new RequestError(404, "Turma não encontrada. Confira o código e tente novamente.")
  checkEventAccess(state, turma)
  return turma
}
function checkEventAccess(state: State, turma: Turma) {
  if (find(state.quizzes, turma.quizId).excluido)
    throw new RequestError(404, "Este quiz foi excluído e o código da turma não está mais disponível.")
}
function context(state: State, p: Participation) {
  return p.turmaId ? find(state.turmas, p.turmaId) : { snapshot: p.snapshot || find(state.quizzes, p.quizId), name: "Jornada", status: "open" }
}
// Server timestamps determine ranking, independent of client clock or submitted duration.
function elapsedTime(p: Participation, end: number) {
  const start = Date.parse(p.enrolledAt ?? p.startedAt ?? "")
  return Number.isFinite(start) && start > 0 && Number.isFinite(end) ? Math.max(0, end - start) : 0
}

function freezeTime(p: Participation, end: string) {
  if (p.tempoMs != null) return
  p.tempoMs = elapsedTime(p, Date.parse(end))
  p.tempoSegundos = Math.floor(p.tempoMs / 1000)
}

function view(state: State, p: Participation) {
  const turma = context(state, p)
  const { snapshot: _snapshot, ...safe } = p
  return {
    ...safe,
    elapsedMs: p.tempoMs ?? elapsedTime(p, Date.now()),
    title: turma.snapshot.title,
    turma: turma.name,
    closed: turma.status === "closed",
    questions: turma.snapshot.questions.map((q) => {
      const answered = p.answers.some((a) => a.questionId === q.id)
      return {
        id: q.id,
        text: q.text,
        options: q.options,
        ...(answered ? { correct: q.correct, explanation: q.explanation } : {}),
      }
    }),
  }
}
export function createApp(
  store = new Store(),
  production = process.env.NODE_ENV === "production",
) {
  const app = express()
  app.disable("x-powered-by")
  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store")
    next()
  })
  app.use("/api", (req, _res, next) => {
    if (
      !["GET", "HEAD"].includes(req.method) &&
      req.headers.origin &&
      new URL(req.headers.origin).host !== req.headers.host
    )
      return next(new RequestError(403, "Origem não permitida."))
    next()
  })
  app.use(express.json({ limit: "512kb" }))
  app.use("/api", async (req, res, next) => {
    try {
      const path = req.path.split("/").filter(Boolean)
      const body = req.body || {}
      const method = req.method
      const state = store.read()
      if (path[0] === "auth") {
        if (req.path === "/auth/admin/register" && method === "POST") {
          await store.change("administradores", draft => registerAdmin(req, body, draft.administradores))
          res.status(201).json(authenticate("/api/auth/admin", req, res, body, [], () => {}, store.read().administradores))
          return
        }
        const result =
          req.path === "/auth/register"
            ? await store.change("participantes", (draft) =>
                authenticate(
                  "/api" + req.path,
                  req,
                  res,
                  body,
                  draft.participantes,
                  (account) =>
                    draft.participantes.push({ ...account, jornadasDesbloqueadas: [], createdAt: now() }),
                ),
              )
            : authenticate(
                "/api" + req.path,
                req,
                res,
                body,
                state.participantes,
                () => {},
                state.administradores,
              )
        res.json(result)
        return
      }
      if (path[0] === "health" && method === "GET") {
        res.json({ ok: true })
        return
      }
      if (path[0] === "rede") {
        requireSession(req, "admin")
        res.json(
          Object.values(networkInterfaces())
            .flat()
            .filter((a) => a?.family === "IPv4" && !a.internal)
            .map((a) => a!.address),
        )
        return
      }
      if (path[0] === "qrcode" && method === "GET") {
        requireSession(req, "admin")
        qrPdf(res, state, path[1], path[2], req.query.origin)
        return
      }
      if (method === "DELETE" && path[0] === "admin" && path[1] === "jornadas") path.shift()
      if (path[0] === "jornadas") {
        requireSession(req, "admin")
        if (method === "GET" && path.length === 1) {
          res.json(state.jornadas.filter(j => !j.excluido || req.query.archived === "true"))
          return
        }
        if (method === "DELETE" && path.length === 2) {
          const result = await store.change("jornadas", draft => {
            const j = find(draft.jornadas, path[1])
            check(j.id !== defaultId && j.tipo !== "padrao", "A jornada padrão não pode ser excluída.")
            j.excluido = true
            j.excluidoEm ??= now()
            j.ativa = false
            return j
          })
          res.json(result)
          return
        }
        const create = method === "POST" && path.length === 1
        if (create || (method === "PUT" && path.length === 2)) {
          const saved = await store.change("jornadas", draft => {
            const existing = create ? undefined : find(draft.jornadas, path[1])
            check(!existing?.excluido, "Esta jornada foi excluída.")
            check(existing?.tipo !== "padrao", "A jornada padrão é fixa.")
            const titulo = text(body.titulo ?? existing?.titulo, 100)
            const descricao = text(body.descricao ?? body.publicoAlvo ?? existing?.descricao ?? "", 500, true)
            const ativa = body.ativa ?? existing?.ativa ?? true
            check(typeof ativa === "boolean", "Status inválido.")
            const quizIds = body.quizIds === undefined ? existing?.quizIds ?? [] : body.quizIds
            check(Array.isArray(quizIds) &&
              new Set(quizIds).size === quizIds.length &&
              quizIds.every(id => draft.quizzes.some(q => q.id === id && !q.archivedAt)),
              "Selecione apenas quizzes ativos, sem repetições.")
            if (existing) return Object.assign(existing, { titulo, descricao, ativa, quizIds })
            let codigoAcesso: string
            do {
              codigoAcesso = "JORN-" + randomBytes(4).toString("hex").toUpperCase()
            } while (draft.jornadas.some(j => j.codigoAcesso === codigoAcesso))
            const item = { id: randomUUID(), tipo: "restrita" as const, titulo, descricao, ativa, codigoAcesso, quizIds }
            draft.jornadas.push(item)
            return item
          })
          res.status(create ? 201 : 200).json(saved)
          return
        }
      }
      if (method === "GET" && path.length === 4 && path[0] === "participante" &&
          path[1] === "turmas" && path[3] === "ranking") {
        const user = requireSession(req, "participante")
        const turma = state.turmas.find(t => t.id === path[2])
        if (!turma) throw new RequestError(404, "O ranking desta turma não está mais disponível.")
        const members = state.respostas.filter(p => p.turmaId === turma.id)
        if (!members.some(p => p.participantId === user.id))
          throw new RequestError(403, "Você não participou desta turma.")
        const ranking = ranked(members.filter(p => p.status === "completed")).map(p => ({
          posicao: p.position,
          participanteId: p.participantId,
          nome: p.name,
          acertos: p.correct,
          totalQuestoes: p.total,
          tempoSegundos: p.tempoSegundos ?? null,
          tempoMs: p.tempoMs ?? null,
          isCurrentUser: p.participantId === user.id,
        }))
        res.json({
          turmaId: turma.id,
          turmaNome: turma.name,
          quizTitulo: turma.snapshot.title,
          status: turma.status === "open" ? "ativa" : "encerrada",
          totalParticipantes: members.length,
          minhaPosicao: ranking.find(p => p.isCurrentUser)?.posicao ?? null,
          ranking,
        })
        return
      }
      if (path[0] === "participante" && path[1] === "jornadas") {
        const user = requireSession(req, "participante")
        const present = (s: State) => unlocked(s, user.id).map(({ codigoAcesso, ...j }) => ({
          ...j, stages: journeyStages(s, user.id, j.id),
        }))
        if (method === "GET" && path.length === 2) {
          res.json(present(state))
          return
        }
        if (method === "POST" && path[2] === "desbloquear") {
          const code = text(body.codigoAcesso, 40).toUpperCase()
          const result = await store.change("participantes", draft => {
            const j = draft.jornadas.find(j => j.codigoAcesso === code)
            check(!j?.excluido, "Esta jornada foi excluída. O código não está mais disponível.")
            check(j?.ativa, "Código inválido ou jornada inativa.")
            const ids = find(draft.participantes, user.id).jornadasDesbloqueadas
            const jaDesbloqueada = ids.includes(j.id)
            if (!jaDesbloqueada) ids.push(j.id)
            return { ...present(draft).find(item => item.id === j.id), jaDesbloqueada }
          })
          res.json(result)
          return
        }
      }
      if (path[0] === "quizzes") {
        requireSession(req, "admin")
        if (path.length === 1 && method === "GET") {
          res.json(state.quizzes.filter((q) => req.query.archived === 'true' || (!q.excluido && !q.archivedAt)).map(q => ({ ...q, turmasCount: state.turmas.filter(t => t.quizId === q.id).length, journeyCount: reportParticipations(state.respostas.filter(p => p.quizId === q.id && !isEvent(p) && !p.demo)).length })))
          return
        }
        if (path.length === 1 && method === "POST") {
          const quiz: Quiz = {
            ...inputQuiz(body),
            id: randomUUID(),
            version: 1,
            createdAt: now(),
            updatedAt: now(),
            archivedAt: null,
          }
          await store.change("quizzes", s => {
            if (quiz.modo === "jornada") setDestination(s, quiz, body.jornadaId)
            s.quizzes.push(quiz)
          })
          res.status(201).json(quiz)
          return
        }
        const quiz = find(state.quizzes, path[1])
        if (quiz.excluido && method !== "DELETE") throw new RequestError(404, "Este quiz foi excluído.")
        if (path.length === 2 && method === "GET") {
          res.json({ ...quiz, semVinculo: !!quiz.restrito && !state.jornadas.some(j => j.quizIds.includes(quiz.id)) })
          return
        }
        if (path.length === 2 && method === "PATCH") {
          const input = inputQuiz(body)
          const result = await store.change("quizzes", (s) => {
            const q = find(s.quizzes, quiz.id)
            check(!q.archivedAt, "Quiz arquivado.")
            if (body.version !== q.version)
              throw new RequestError(
                409,
                "O quiz foi alterado. Reabra o editor antes de salvar.",
              )
            Object.assign(q, input, {
              version: q.version + 1,
              updatedAt: now(),
            })
            if (q.modo === "jornada" && body.destinoPendente !== undefined) {
              check(q.restrito && !s.jornadas.some(j => j.quizIds.includes(q.id)),
                "Este quiz já foi vinculado. Reabra o editor.")
              setDestination(s, q, body.destinoPendente)
            }
            return q
          })
          res.json(result)
          return
        }
        if (path.length === 2 && method === "DELETE") {
          const result = await store.change("quizzes", (s) => {
            const q = find(s.quizzes, quiz.id)
            q.excluido = true
            q.excluidoEm ??= now()
            q.archivedAt = q.excluidoEm
            return { archived: true, excluido: true, excluidoEm: q.excluidoEm }
          })
          res.json(result)
          return
        }
        if (path[2] === "turmas" && method === "GET") {
          res.json(
            state.turmas
              .filter((t) => t.quizId === quiz.id)
              .map(({ snapshot, ...t }) => ({
                ...t,
                quizVersion: snapshot.version,
                participants: state.respostas.filter(p => p.turmaId === t.id).length,
              })),
          )
          return
        }
        if (path[2] === "turmas" && method === "POST") {
          const name = text(body.name, 100)
          check(
            !body.date ||
              (typeof body.date === "string" &&
                !Number.isNaN(Date.parse(body.date))),
            "Data inválida.",
          )
          const result = await store.change("turmas", (s) => {
            const current = find(s.quizzes, quiz.id)
            check(!current.archivedAt, "Quiz arquivado.")
            const turma: Turma = {
              id: randomUUID(),
              quizId: quiz.id,
              code: newTurmaCode(s),
              name,
              date: body.date ? new Date(body.date).toISOString() : null,
              status: "open",
              snapshot: structuredClone(current),
              createdAt: now(),
              closedAt: null,
              demo: false,
            }
            s.turmas.push(turma)
            return turma
          })
          res.status(201).json(result)
          return
        }
      }
      if (path[0] === "turmas") {
        requireSession(req, "admin")
        if (path.length === 1 && method === 'GET') { res.json(state.turmas.map(({snapshot, ...t}) => t)); return }
        const turma = find(state.turmas, path[1])
        if (method === 'DELETE' && path.length === 2) {
          await store.changeMany(['turmas','respostas'], s => { s.turmas = s.turmas.filter(t => t.id !== turma.id); s.respostas = s.respostas.filter(p => p.turmaId !== turma.id) })
          res.json({ok: true}); return
        }
        if (method === 'PATCH' && body.name !== undefined) {
          const name = text(body.name, 100)
          check(!body.date || !Number.isNaN(Date.parse(body.date)), 'Data inválida.')
          res.json(await store.change('turmas', s => { const t = find(s.turmas, turma.id); t.name = name; if (body.date !== undefined) t.date = body.date ? new Date(body.date).toISOString() : null; return t })); return
        }
        if (path.length === 2 && method === "PATCH") {
          check(
            body.status === "closed" || body.status === "open",
            "Situação inválida.",
          )
          res.json(
            await store.change("turmas", (s) => {
              if (
                body.status === "closed" &&
                !body.confirm &&
                s.respostas.some(
                  (p) => p.turmaId === turma.id && p.status !== "completed",
                )
              )
                throw new RequestError(
                  409,
                  "Há participantes pendentes. Confirme o encerramento.",
                )
              const t = find(s.turmas, turma.id)
              t.status = body.status
              t.closedAt = body.status === "closed" ? now() : null
              return t
            }),
          )
          return
        }
        if (method === "GET") {
          const rows = ranked(
            state.respostas.filter((p) => p.turmaId === turma.id),
          )
          res.json(
            path[2] === "ranking"
              ? rows.filter((p) => p.status === "completed")
              : {
                  turma: { ...turma, title: turma.snapshot.title, snapshot: undefined },
                  rows,
                  stats: statistics(rows),
                },
          )
          return
        }
      }
      if (path[0] === 'jornada') {
        if (method === 'GET' && path[2] === 'ranking') {
          requireSession(req, 'admin')
          res.json(ranked(reportParticipations(state.respostas.filter(p => p.quizId === path[1] && !isEvent(p) && !p.demo))))
          return
        }
        const user = requireSession(req, 'participante')
        if (method === 'POST' && path[2] === 'inscricao') {
          const p = await store.change('respostas', s => {
            const q = find(s.quizzes, path[1])
            const jornadaId = body.jornadaId ?? defaultId
            const stage = journeyStages(s, user.id, jornadaId).find(stage => stage.id === q.id)
            check(stage, "Quiz indisponível nesta jornada.")
            check(stage.status !== 'locked', 'Conclua a etapa anterior com 100% para desbloquear.')
            const completed = s.respostas.find(p => p.participantId === user.id && p.quizId === q.id && p.status === 'completed' && p.correct >= q.questions.length && !p.demo)
            if (completed) return completed
            const previous = s.respostas.find(p => p.participantId === user.id && p.quizId === q.id && !isEvent(p) && (p.jornadaId ?? defaultId) === jornadaId && p.status !== 'completed')
            if (previous) {
              // An unused enrollment is not a resumption of a timed attempt.
              if (!previous.answers.length) {
                previous.enrolledAt = previous.startedAt = now()
                delete previous.tempoMs
                delete previous.tempoSegundos
              }
              previous.jornadaId = jornadaId
              return previous
            }
            const p: Participation = { jornadaId, id: randomUUID(), participantId: user.id, quizId: q.id, turmaId: null, snapshot: structuredClone(q), name: find(s.participantes, user.id).name, enrolledAt: now(), startedAt: now(), completedAt: null, status: 'enrolled', answers: [], correct: 0, total: q.questions.length, xp: 0, demo: false }
            s.respostas.push(p); return p
          })
          res.json(view(store.read(), p)); return
        }
      }
      if (path[0] === "acesso") {
        const user = requireSession(req, "participante")
        const turma = turmaByCode(state, path[1])
        if (method === "GET") {
          res.json({
            name: turma.name,
            title: turma.snapshot.title,
            status: turma.status,
          })
          return
        }
        if (method === "POST" && path[2] === "inscricao") {
          const p = await store.change("respostas", (s) => {
            const t = find(s.turmas, turma.id)
            checkEventAccess(s, t)
            const previous = s.respostas.find(
              (p) => p.turmaId === t.id && p.participantId === user.id,
            )
            if (previous) return previous
            check(t.status === "open", "Esta turma está encerrada.")
            const account = find(s.participantes, user.id)
            const item: Participation = {
              id: randomUUID(),
              participantId: user.id,
              quizId: t.quizId,
              turmaId: t.id,
              turmaNome: t.name,
              modo: "evento",
              name: account.name,
              enrolledAt: now(),
              startedAt: now(),
              completedAt: null,
              status: "enrolled",
              answers: [],
              correct: 0,
              total: t.snapshot.questions.length,
              xp: 0,
              demo: t.demo,
            }
            s.respostas.push(item)
            return item
          })
          res.json(view(store.read(), p))
          return
        }
      }
      if (path[0] === "participacoes") {
        const user = requireSession(req, "participante")
        const own = (s: State) => {
          const p = find(s.respostas, path[1])
          if (p.participantId !== user.id)
            throw new RequestError(403, "Participação de outra pessoa.")
          if (isEvent(p) && !p.turmaId)
            throw new RequestError(404, "A turma desta participação não está mais disponível.")
          if (p.turmaId && p.status !== "completed") checkEventAccess(s, find(s.turmas, p.turmaId))
          if (p.turmaId === null && p.status !== "completed") {
            const stage = journeyStages(s, user.id, p.jornadaId).find(item => item.id === p.quizId)
            check(stage && stage.status !== "locked", "Etapa indisponível nesta jornada.")
          }
          return p
        }
        if (method === "GET") {
          res.json(view(state, own(state)))
          return
        }
        if (method === "PUT" && path[2] === "respostas") {
          const p = await store.change("respostas", (s) => {
            const p = own(s)
            const t = context(s, p)
            const q = find(t.snapshot.questions, path[3])
            check(
              Number.isInteger(body.selected) &&
                body.selected >= 0 &&
                body.selected < q.options.length,
              "Alternativa inválida.",
            )
            const previous = p.answers.find((a) => a.questionId === q.id)
            if (previous) {
              if (previous.selected !== body.selected)
                throw new RequestError(409, "Resposta já confirmada.")
              return p
            }
            check(
              t.status === "open" && p.status !== "completed",
              "Esta participação está encerrada.",
            )
            check(
              t.snapshot.questions[p.answers.length]?.id === q.id,
              "Responda às questões na ordem.",
            )
            p.answers.push({
              questionId: q.id,
              selected: body.selected,
              correct: body.selected === q.correct,
              answeredAt: now(),
            })
            p.startedAt ||= now()
            if (p.answers.length === p.total) freezeTime(p, p.answers[p.total - 1].answeredAt!)
            p.status = "started"
            p.correct = p.answers.filter((a) => a.correct).length
            return p
          })
          res.json(view(store.read(), p))
          return
        }
        if (method === "POST" && path[2] === "conclusao") {
          const p = await store.change("respostas", (s) => {
            const p = own(s)
            if (p.status === "completed") return p
            const t = context(s, p)
            check(t.status === "open", "Esta turma está encerrada.")
            if (body.partial === true) {
              const answers = body.answers
              check(Array.isArray(answers) && answers.length >= p.answers.length &&
                answers.length <= Math.min(p.total, p.answers.length + 1),
                "Respostas desatualizadas. Reabra o quiz.")
              for (const [i, item] of answers.entries()) {
                const question = t.snapshot.questions[i]
                check(item?.questionId === question.id && Number.isInteger(item.selected) &&
                  item.selected >= 0 && item.selected < question.options.length, "Resposta inválida.")
                if (p.answers[i]) {
                  check(p.answers[i].selected === item.selected, "Resposta já confirmada.")
                } else {
                  p.answers.push({ questionId: question.id, selected: item.selected,
                    correct: item.selected === question.correct, answeredAt: now() })
                  p.startedAt ||= now()
                }
              }
              if (!p.answers.length) return p
              p.partial = p.answers.length < p.total
              p.correct = p.answers.filter(a => a.correct).length
            } else {
              check(p.answers.length === p.total, "Responda a todas as perguntas.")
            }
            p.modo = p.turmaId === null ? "jornada" : "evento"
            if (p.turmaId) p.turmaNome = t.name
            p.respostasDetalhadas = p.answers.map(a => ({
              questionId: a.questionId, alternativaEscolhida: a.selected, correta: a.correct,
            }))
            p.status = "completed"
            const lastAnswer = p.answers[p.answers.length - 1]
            p.completedAt = p.answers.length === p.total ? lastAnswer?.answeredAt ?? now() : now()
            freezeTime(p, p.completedAt)
            p.xp = p.correct * 16
            refreshJourneyRecords(s)
            return p
          })
          res.json(view(store.read(), p))
          return
        }
      }
      if (path[0] === "me" && method === "GET") {
        const user = requireSession(req, "participante")
        const account = find(state.participantes, user.id)
        const history = state.respostas.filter(
          (p) => p.participantId === user.id,
        )
        const done = history.filter((p) => p.status === "completed" && !p.demo)
        refreshJourneyRecords(state)
        const xp = done.reduce((n, p) => n + (p.xpEarned ?? p.xp), 0)
        const levels = [
          { name: "Explorador da Cidadania", min: 0 },
          { name: "Aprendiz Cívico", min: 80 },
          { name: "Cidadão Participativo", min: 240 },
          { name: "Embaixador da Cidadania", min: 480 },
        ]
        const levelIndex = levels.filter((l) => xp >= l.min).length - 1
        const turmas = new Map(state.turmas.map(t => [t.id, t]))
        const quizOf = (p: Participation) => (p.turmaId ? turmas.get(p.turmaId)?.snapshot : undefined)
          ?? p.snapshot ?? state.quizzes.find(q => q.id === p.quizId)
        const themes = new Set(done.map(p => quizOf(p)?.theme).filter(theme => theme !== undefined))
        res.json({
          name: account.name,
          xp,
          level: levels[levelIndex].name,
          levelIndex,
          next: levels[levelIndex + 1]?.min || null,
          minimum: levels[levelIndex].min,
          badges: [
            { name: "Primeira participação", unlocked: done.length > 0 },
            {
              name: "Acertou todas!",
              unlocked: done.some((p) => p.correct === p.total),
            },
            { name: "Três temas explorados", unlocked: themes.size >= 3 },
          ],
          history: history.filter(p =>
            !state.quizzes.some(q => q.id === p.quizId && q.excluido) &&
            !state.jornadas.some(j => j.id === p.jornadaId && j.excluido)
          ).map(item => {
            const { snapshot: _snapshot, ...p } = item
            const turma = p.turmaId ? turmas.get(p.turmaId) : undefined
            const modo = p.turmaId ? "evento" : p.modo ?? "jornada"
            const turmaNome = turma?.name ?? p.turmaNome ?? null
            return {
              ...p, modo, turmaId: turma?.id ?? null, turmaNome,
              title: quizOf(item)?.title ?? "Quiz indisponível",
              turma: turmaNome ?? (modo === "evento" ? "Evento" : "Jornada"),
            }
          }),
          available: journeyStages(state, user.id),
        })
        return
      }
      if (path[0] === "relatorios" && method === "GET") {
        requireSession(req, "admin")
        const scoped = path.length !== 1
        if (scoped) check(path.length === 3 && ["quizzes", "turmas"].includes(path[1]), "Filtro inválido.")
        const format = String(req.query.formato || (scoped ? "csv" : "json"))
        check(["csv", "pdf", "json"].includes(format), "Formato inválido.")
        const report = filteredReport(state, {
          situacao: String(req.query.situacao || "todos"),
          jornadaId: String(req.query.jornadaId || ""),
          modo: String(req.query.modo || "todos"),
          quizId: path[1] === "quizzes" ? path[2] : String(req.query.quizId || ""),
          turmaId: path[1] === "turmas" ? path[2] : String(req.query.turmaId || ""),
        })
        if (format === "json") res.json(report)
        else exportReport(res, format, report.title, report.rows, report.analise)
        return
      }
      throw new RequestError(404, "Rota não encontrada.")
    } catch (error) {
      next(error)
    }
  })
  if (production) {
    app.use(express.static(resolve("dist")))
    app.use((req, res, next) =>
      req.method === "GET" && !req.path.startsWith("/api")
        ? res.sendFile(resolve("dist/index.html"))
        : next(),
    )
  }
  app.use(
    (error: unknown, _req: Request, res: Response, _next: NextFunction) => {
      const status =
        error instanceof RequestError
          ? error.status
          : error instanceof SyntaxError
            ? 400
            : (error as { status?: number })?.status === 413
              ? 413
              : 500
      if (status === 500)
        console.error(
          "Falha interna na API:",
          error instanceof Error ? error.message : "Erro desconhecido",
        )
      res
        .status(status)
        .json({
          error:
            status === 500
              ? "Falha interna. Tente novamente."
              : error instanceof Error
                ? error.message
                : "Requisição inválida.",
        })
    },
  )
  return app
}

import { filteredReport } from './reportFilters'
import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express"
import { randomUUID } from "node:crypto"
import { networkInterfaces } from "node:os"
import { resolve } from "node:path"
import { authenticate, requireSession, RequestError } from "./auth"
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
function turmaByCode(state: State, code: string) {
  const turma = state.turmas.find((t) => t.code === code || t.id === code)
  if (!turma) throw new RequestError(404, "Turma não encontrada.")
  return turma
}
function context(state: State, p: Participation) {
  return p.turmaId ? find(state.turmas, p.turmaId) : { snapshot: p.snapshot || find(state.quizzes, p.quizId), name: "Jornada", status: "open" }
}
function view(state: State, p: Participation) {
  const turma = context(state, p)
  const { snapshot: _snapshot, ...safe } = p
  return {
    ...safe,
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
                    draft.participantes.push({ ...account, createdAt: now() }),
                ),
              )
            : authenticate(
                "/api" + req.path,
                req,
                res,
                body,
                state.participantes,
                () => {},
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
      if (path[0] === "quizzes") {
        requireSession(req, "admin")
        if (path.length === 1 && method === "GET") {
          res.json(state.quizzes.filter((q) => req.query.archived === 'true' || !q.archivedAt).map(q => ({ ...q, turmasCount: state.turmas.filter(t => t.quizId === q.id).length, journeyCount: state.respostas.filter(p => p.quizId === q.id && p.turmaId === null).length })))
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
          await store.change("quizzes", (s) => s.quizzes.push(quiz))
          res.status(201).json(quiz)
          return
        }
        const quiz = find(state.quizzes, path[1])
        if (path.length === 2 && method === "GET") {
          res.json(quiz)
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
            return q
          })
          res.json(result)
          return
        }
        if (path.length === 2 && method === "DELETE") {
          const result = await store.change("quizzes", (s) => {
            const q = find(s.quizzes, quiz.id)
            if (s.turmas.some((t) => t.quizId === q.id) || s.respostas.some(p => p.quizId === q.id)) {
              q.archivedAt = now()
              return { archived: true }
            }
            s.quizzes = s.quizzes.filter((q) => q.id !== quiz.id)
            return { archived: false }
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
              code: randomUUID(),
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
                  turma: { ...turma, snapshot: undefined },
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
          res.json(ranked(state.respostas.filter(p => p.quizId === path[1] && p.turmaId === null && !p.demo)))
          return
        }
        const user = requireSession(req, 'participante')
        if (method === 'POST' && path[2] === 'inscricao') {
          const p = await store.change('respostas', s => {
            const q = find(s.quizzes, path[1])
            check((q.modo || 'jornada').toLowerCase().trim() === 'jornada' && !q.archivedAt, 'Quiz indisponível na Jornada.')
            const completed = s.respostas.find(p => p.participantId === user.id && p.quizId === q.id && p.status === 'completed' && !p.demo)
            if (completed) return completed
            const previous = s.respostas.find(p => p.participantId === user.id && p.quizId === q.id && p.turmaId === null)
            if (previous) return previous
            const p: Participation = { id: randomUUID(), participantId: user.id, quizId: q.id, turmaId: null, snapshot: structuredClone(q), name: find(s.participantes, user.id).name, enrolledAt: now(), startedAt: null, completedAt: null, status: 'enrolled', answers: [], correct: 0, total: q.questions.length, xp: 0, demo: false }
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
              name: account.name,
              enrolledAt: now(),
              startedAt: null,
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
            check(
              context(s, p).status === "open",
              "Esta turma está encerrada.",
            )
            check(
              p.answers.length === p.total,
              "Responda a todas as perguntas.",
            )
            if (p.turmaId === null && s.respostas.some(other => other.id !== p.id && other.participantId === p.participantId && other.quizId === p.quizId && other.status === "completed" && !other.demo)) throw new RequestError(409, "Quiz já concluído em um evento. Consulte seu progresso.")
            p.status = "completed"
            p.completedAt = now()
            p.xp = p.correct * 16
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
        const xp = done.reduce((n, p) => n + p.xp, 0)
        const levels = [
          { name: "Explorador da Cidadania", min: 0 },
          { name: "Aprendiz Cívico", min: 80 },
          { name: "Cidadão Participativo", min: 240 },
          { name: "Embaixador da Cidadania", min: 480 },
        ]
        const levelIndex = levels.filter((l) => xp >= l.min).length - 1
        const themes = new Set(
          done.map((p) => context(state, p).snapshot.theme),
        )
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
          history: history.map(({ snapshot: _snapshot, ...p }) => ({
            ...p,
            title: context(state, p).snapshot.title,
            turma: context(state, p).name,
          })),
          available: state.quizzes.filter(q => (q.modo || 'jornada').toLowerCase().trim() === 'jornada' && !q.archivedAt).map(q => ({
            id: q.id, code: q.id, title: q.title, theme: q.theme, name: 'Jornada',
            status: history.some(p => p.quizId === q.id && p.status === 'completed' && !p.demo) ? 'completed' : history.find(p => p.quizId === q.id && p.turmaId === null)?.status || 'available',
          })),
        })
        return
      }
      if (path[0] === 'relatorios' && path.length === 1 && method === 'GET') {
        requireSession(req, 'admin')
        const report = filteredReport(state, { modo: String(req.query.modo || 'todos'), quizId: String(req.query.quizId || ''), turmaId: String(req.query.turmaId || '') })
        const format = String(req.query.formato || 'json')
        check(['json','csv','pdf'].includes(format), 'Formato inválido.')
        if (format === 'json') res.json(report)
        else exportReport(res, format, report.title, report.rows)
        return
      }
      if (path[0] === "relatorios" && method === "GET") {
        requireSession(req, "admin")
        const format = String(req.query.formato || "csv")
        check(["csv", "pdf"].includes(format), "Formato inválido.")
        check(["quizzes", "turmas"].includes(path[1]), "Filtro inválido.")
        const title =
          path[1] === "quizzes"
            ? find(state.quizzes, path[2]).title
            : (() => {
                const t = find(state.turmas, path[2])
                return t.snapshot.title + " — " + t.name
              })()
        const items = state.respostas.filter(
          (p) =>
            !p.demo &&
            (path[1] === "quizzes"
              ? p.quizId === path[2]
              : p.turmaId === path[2]),
        )
        exportReport(
          res,
          format,
          title,
          ranked(items).map((p) => ({
            ...p,
            turma: context(state, p).name,
          })),
        )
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

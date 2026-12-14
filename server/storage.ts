import { Prisma, type PrismaClient } from "@prisma/client"
import { isDeepStrictEqual } from "node:util"
import { prisma } from "./prisma.js"
import type { State, Participation, Quiz, Answer } from "./model.js"
import { defaultId, isEvent, syncJourneys } from "./journey.js"

type Tx = Prisma.TransactionClient
const iso = (date: Date | null) => date?.toISOString() ?? null
const json = (value: unknown) => value as Prisma.InputJsonValue
const seq = { sequencia: "asc" } as const
function password(value: string) {
  const [salt, hash] = value.split(":")
  return { salt, hash }
}

async function load(
  tx: Tx,
  participantId?: string,
  credentials = false,
): Promise<State> {
  const quizzes = await tx.quiz.findMany({ orderBy: seq })
  const trails = await tx.jornada.findMany({
    orderBy: seq,
    include: { etapas: { orderBy: { ordem: "asc" } } },
  })
  const groups = await tx.turma.findMany({ orderBy: seq })
  const people = await tx.participante.findMany({
    where: { id: participantId },
    orderBy: seq,
    select: {
      id: true,
      nome: true,
      email: true,
      criadoEm: true,
      demo: true,
      senhaHash: credentials,
      jornadas: {
        orderBy: { desbloqueadoEm: "asc" },
        select: { jornadaId: true },
      },
    },
  })
  const admins = credentials ? await tx.admin.findMany() : []
  const attempts = await tx.tentativa.findMany({
    where: { participanteId: participantId },
    orderBy: seq,
  })
  return {
    administradores: admins.map((a) => ({
      id: a.id,
      username: a.login,
      ...password(a.senhaHash),
      createdAt: a.criadoEm.toISOString(),
    })),
    participantes: people.map((p) => ({
      id: p.id,
      name: p.nome,
      email: p.email,
      createdAt: iso(p.criadoEm),
      ...password(p.senhaHash ?? ":"),
      demo: p.demo,
      jornadasDesbloqueadas: p.jornadas.map((j) => j.jornadaId),
    })),
    quizzes: quizzes.map((q) => ({
      id: q.id,
      title: q.titulo,
      theme: q.tema,
      description: q.descricao,
      modo: q.modo,
      questions: q.questoes as unknown as Quiz["questions"],
      version: q.versao,
      restrito: q.restrito,
      createdAt: iso(q.criadoEm),
      updatedAt: iso(q.atualizadoEm),
      archivedAt: iso(q.excluidoEm),
      excluido: q.excluido,
      excluidoEm: iso(q.excluidoEm) ?? undefined,
    })),
    jornadas: trails.map((j) => ({
      id: j.id,
      titulo: j.titulo,
      descricao: j.descricao,
      tipo: j.tipo,
      ativa: j.ativa,
      codigoAcesso: j.codigoAcesso ?? undefined,
      excluido: j.excluido,
      excluidoEm: iso(j.excluidoEm) ?? undefined,
      quizIds: j.etapas.map((e) => e.quizId),
    })),
    turmas: groups.map((t) => ({
      id: t.id,
      quizId: t.quizId,
      name: t.nome,
      code: t.codigo,
      status: t.status === "ativa" ? "open" : "closed",
      createdAt: iso(t.criadoEm),
      closedAt: iso(t.encerradaEm),
      date: iso(t.data),
      demo: t.demo,
      snapshot: t.snapshot as unknown as Quiz,
    })),
    respostas: attempts.map((p) => ({
      id: p.id,
      participantId: p.participanteId,
      name: p.nome,
      quizId: p.quizId,
      modo: p.modo,
      jornadaId: p.jornadaId ?? undefined,
      turmaId: p.turmaId,
      turmaNome: p.turmaNome ?? undefined,
      status: p.status,
      enrolledAt: iso(p.inscritoEm),
      startedAt: iso(p.inicio),
      completedAt: iso(p.dataConclusao),
      tempoMs: p.tempoMs ?? undefined,
      tempoSegundos: p.tempoSegundos ?? undefined,
      correct: p.acertos,
      total: p.totalQuestoes,
      xp: p.pontuacao,
      xpEarned: p.status === "completed" ? p.xpGanho : undefined,
      partial: p.parcial,
      demo: p.demo,
      primeiraTentativa: p.primeiraTentativa,
      melhorAcerto: p.melhorAcerto ?? undefined,
      melhorPercentual: p.melhorPercentual ?? undefined,
      snapshot: (p.snapshot ?? undefined) as unknown as Quiz | undefined,
      answers: p.respostas as unknown as Answer[],
      respostasDetalhadas:
        p.respostasDetalhadas as unknown as Participation["respostasDetalhadas"],
    })),
  }
}

function changed<T extends { id: string }>(old: T[], next: T[]) {
  const original = new Map(old.map((item) => [item.id, item]))
  return next.filter((item) => !isDeepStrictEqual(original.get(item.id), item))
}

function markFirst(attempts: Participation[]) {
  const seen = new Set<string>()
  const ordered = attempts
    .filter((p) => p.status === "completed")
    .sort((a, b) => (a.completedAt ?? "").localeCompare(b.completedAt ?? ""))
  for (const p of ordered) {
    const key = JSON.stringify([
      p.participantId,
      p.quizId,
      isEvent(p) ? p.turmaId : (p.jornadaId ?? defaultId),
    ])
    p.primeiraTentativa = !seen.has(key)
    seen.add(key)
  }
}

// Só grava registros alterados. Chaves estrangeiras e vínculos são atualizados na mesma transação.
async function persist(tx: Tx, before: State, state: State) {
  const removed = before.turmas
    .filter((t) => !state.turmas.some((g) => g.id === t.id))
    .map((t) => t.id)
  if (removed.length) {
    await tx.tentativa.deleteMany({ where: { turmaId: { in: removed } } })
    await tx.turma.deleteMany({ where: { id: { in: removed } } })
  }
  for (const a of changed(before.administradores, state.administradores)) {
    await tx.admin.upsert({
      where: { login: a.username },
      update: a.username === "admin" ? { senhaHash: a.salt + ":" + a.hash } : {},
      create: {
        id: a.id,
        login: a.username,
        nome: a.username,
        senhaHash: a.salt + ":" + a.hash,
        criadoEm: a.createdAt,
      },
    })
  }
  for (const q of changed(before.quizzes, state.quizzes)) {
    const data = {
      titulo: q.title,
      tema: q.theme,
      descricao: q.description,
      modo: q.modo,
      questoes: json(q.questions),
      versao: q.version,
      restrito: !!q.restrito,
      excluido: !!(q.excluido || q.archivedAt),
      excluidoEm: q.excluidoEm ?? q.archivedAt,
      criadoEm: q.createdAt,
      atualizadoEm: q.updatedAt,
    }
    await tx.quiz.upsert({
      where: { id: q.id },
      create: { id: q.id, ...data },
      update: data,
    })
  }
  for (const j of changed(before.jornadas, state.jornadas)) {
    const data = {
      titulo: j.titulo,
      descricao: j.descricao,
      tipo: j.tipo,
      ativa: j.ativa,
      codigoAcesso: j.codigoAcesso,
      excluido: !!j.excluido,
      excluidoEm: j.excluidoEm ?? null,
    }
    await tx.jornada.upsert({
      where: { id: j.id },
      create: { id: j.id, ...data },
      update: data,
    })
    if (
      !isDeepStrictEqual(
        before.jornadas.find((old) => old.id === j.id)?.quizIds,
        j.quizIds,
      )
    ) {
      await tx.jornadaQuiz.deleteMany({ where: { jornadaId: j.id } })
      if (j.quizIds.length)
        await tx.jornadaQuiz.createMany({
          data: j.quizIds.map((quizId, ordem) => ({
            jornadaId: j.id,
            quizId,
            ordem,
          })),
        })
    }
  }
  for (const t of changed(before.turmas, state.turmas)) {
    const data = {
      quizId: t.quizId,
      nome: t.name,
      codigo: t.code,
      status: t.status === "open" ? "ativa" as const : "encerrada" as const,
      criadoEm: t.createdAt,
      encerradaEm: t.closedAt,
      data: t.date,
      snapshot: json(t.snapshot),
      demo: t.demo,
    }
    await tx.turma.upsert({
      where: { id: t.id },
      create: { id: t.id, ...data },
      update: data,
    })
  }
  for (const p of changed(before.participantes, state.participantes)) {
    if (!before.participantes.some((u) => u.id === p.id)) {
      await tx.participante.upsert({
        where: { id: p.id },
        update: {},
        create: {
          id: p.id,
          nome: p.name,
          email: p.email,
          senhaHash: p.salt + ":" + p.hash,
          criadoEm: p.createdAt,
          demo: !!p.demo,
        },
      })
    }
    if (p.jornadasDesbloqueadas.length)
      await tx.participanteJornada.createMany({
        skipDuplicates: true,
        data: p.jornadasDesbloqueadas.map((jornadaId) => ({
          participanteId: p.id,
          jornadaId,
        })),
      })
  }
  markFirst(state.respostas)
  const recalculate = new Set(
    before.respostas
      .filter((p) => p.turmaId && removed.includes(p.turmaId))
      .map((p) => p.participantId),
  )
  for (const p of changed(before.respostas, state.respostas)) {
    const event = isEvent(p)
    const data = {
      participanteId: p.participantId,
      quizId: p.quizId,
      modo: event ? "evento" as const : "jornada" as const,
      jornadaId: event ? null : (p.jornadaId ?? defaultId),
      turmaId: p.turmaId,
      turmaNome: p.turmaNome,
      nome: p.name,
      status: p.status,
      inscritoEm: p.enrolledAt,
      inicio: p.startedAt,
      dataConclusao: p.completedAt,
      acertos: p.correct,
      totalQuestoes: p.total,
      xpGanho: p.xpEarned ?? p.xp,
      pontuacao: p.xp,
      tempoMs: p.tempoMs ?? null,
      tempoSegundos: p.tempoSegundos ?? null,
      primeiraTentativa: p.primeiraTentativa ?? false,
      respostasDetalhadas: json(p.respostasDetalhadas ?? []),
      respostas: json(p.answers),
      snapshot: p.snapshot ? json(p.snapshot) : Prisma.DbNull,
      melhorAcerto: p.melhorAcerto,
      melhorPercentual: p.melhorPercentual,
      parcial: !!p.partial,
      demo: p.demo,
    }
    await tx.tentativa.upsert({
      where: { id: p.id },
      create: { id: p.id, ...data },
      update: data,
    })
    if (p.status === "completed") recalculate.add(p.participantId)
  }
  for (const id of recalculate) {
    const xpTotal = state.respostas.reduce(
      (sum, p) =>
        sum +
        (p.participantId === id && !p.demo && p.status === "completed"
          ? (p.xpEarned ?? p.xp)
          : 0),
      0,
    )
    await tx.participante.update({ where: { id }, data: { xpTotal } })
  }
}

export class Store {
  constructor(
    readonly client: PrismaClient = prisma,
    private readonly participantId?: string,
  ) {}
  forParticipant(id: string) {
    return new Store(this.client, id)
  }
  read(credentials = false) {
    return this.client.$transaction(
      (tx) => load(tx, this.participantId, credentials),
      { isolationLevel: "RepeatableRead", maxWait: 10000, timeout: 30000 },
    )
  }
  changeMany<T,>(keys: Array<keyof State>, action: (s: State) => T) {
    return this.client.$transaction(
      async (tx) => {
        // Lock compartilhado entre instâncias da API, liberado no commit ou rollback.
        await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtext(current_schema()),173210145)`
        const before = await load(
          tx,
          this.participantId,
          keys.includes("administradores"),
        )
        const draft = structuredClone(before)
        const result = action(draft)
        if (keys.includes("quizzes")) syncJourneys(draft)
        await persist(tx, before, draft)
        return result
      },
      { maxWait: 15000, timeout: 60000 },
    )
  }
  change<T,>(key: keyof State, action: (s: State) => T) {
    return this.changeMany([key], action)
  }
}

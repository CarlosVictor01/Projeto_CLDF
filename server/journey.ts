import type { State, Participation, Jornada } from './model.js'

import { milliseconds } from '../src/features/quiz/duration.js'

export function isEvent(p: Participation) {
  return !!p.turmaId || p.modo === 'evento'
}

function completionTime(p: Participation) {
  const time = Date.parse(p.completedAt ?? '')
  return Number.isFinite(time) ? time : Infinity
}

export function compareResults(a: Participation, b: Participation) {
  if (a.status !== 'completed' || b.status !== 'completed')
    return Number(b.status === 'completed') - Number(a.status === 'completed')
  return b.correct - a.correct ||
    (milliseconds(a) ?? Infinity) - (milliseconds(b) ?? Infinity) ||
    completionTime(a) - completionTime(b) || 0
}

export function reportParticipations(items: Participation[], byJourney = false) {
  const best = new Map<string, Participation>()
  for (const p of items.filter(p => !isEvent(p))) {
    const key = p.participantId + ':' + p.quizId + (byJourney ? ':' + (p.jornadaId ?? defaultId) : '')
    const previous = best.get(key)
    if (!previous || compareResults(p, previous) < 0) best.set(key, p)
  }
  return [...items.filter(isEvent), ...best.values()]
}

export const defaultId = 'jornada-padrao'

export function syncJourneys(state: State) {
  const active = state.quizzes.filter(q => !q.archivedAt && !q.excluido)
  const ids = new Set(active.map(q => q.id))
  const standard: Jornada = {
    id: defaultId, titulo: 'Jornada', tipo: 'padrao', descricao: '', ativa: true,
    quizIds: active.filter(q => q.modo === 'jornada' && !q.restrito).map(q => q.id),
  }
  const restricted = state.jornadas.filter(j => j.tipo === 'restrita')
  for (const j of restricted) if (!j.excluido) j.quizIds = (j.quizIds ?? []).filter(id => ids.has(id))
  state.jornadas = [standard, ...restricted]
}

export function unlocked(state: State, participantId: string) {
  const ids = state.participantes.find(p => p.id === participantId)?.jornadasDesbloqueadas ?? []
  return state.jornadas.filter(j => !j.excluido && j.ativa && (j.tipo === 'padrao' || ids.includes(j.id)))
}

export function journeyStages(state: State, participantId: string, id = defaultId) {
  const journey = unlocked(state, participantId).find(j => j.id === id)
  let unlockedStage = true
  const quizzes = new Map(state.quizzes.map(q => [q.id, q]))
  return (journey?.quizIds ?? []).map(quizId => {
    const q = quizzes.get(quizId)!
    const attempts = state.respostas.filter(p => p.participantId === participantId && p.quizId === q.id && !p.demo && (isEvent(p) || (p.jornadaId ?? defaultId) === id))
    const done = attempts.filter(p => p.status === 'completed')
    const bestCorrect = Math.min(q.questions.length, Math.max(0, ...done.map(p => p.correct)))
    const total = q.questions.length
    const mastered = total > 0 && bestCorrect === total
    const status = mastered ? 'completed' : unlockedStage ? 'current' : 'locked'
    if (!mastered) unlockedStage = false
    return { jornadaId: id, id: q.id, code: q.id, title: q.title, theme: q.theme, name: 'Jornada', status,
      bestCorrect, total, percent: Math.round(bestCorrect / total * 100), xp: bestCorrect * 16,
      maxXp: total * 16, attempted: done.length > 0,
      inProgress: attempts.some(p => !isEvent(p) && (p.jornadaId ?? defaultId) === id && p.status !== 'completed' && p.answers.length > 0) }
  })
}

// Score (xp) remains unchanged for event reports. xpEarned is the profile credit.
// Completion order determines earned XP; unknown dates retain the original array order.
export function refreshJourneyRecords(state: State) {
  const linked = new Set(state.jornadas.flatMap(j => j.quizIds))
  const best = new Map<string, number>()
  const chronological = [...state.respostas].sort((a, b) => (a.completedAt || '').localeCompare(b.completedAt || ''))
  for (const p of chronological) {
    if (p.status !== 'completed' || p.demo) continue
    const quiz = state.quizzes.find(q => q.id === p.quizId)
    if (quiz?.modo !== 'jornada' && isEvent(p) && !linked.has(p.quizId) && p.melhorAcerto === undefined) continue
    const key = p.participantId + ':' + p.quizId
    const previous = best.get(key) || 0
    const correct = Math.min(p.correct, quiz?.questions.length ?? p.total)
    p.xpEarned = Math.max(0, correct - previous) * 16
    p.melhorAcerto = Math.max(previous, correct)
    p.melhorPercentual = Math.round(100 * p.melhorAcerto / (quiz?.questions.length || p.total))
    best.set(key, p.melhorAcerto)
  }
}

import { analyzeQuestions } from "./questionAnalysis.js"
import type { State, Participation } from './model.js'
import { reportStatus, quizLabel, journeyLabel } from '../src/features/admin/reportStatus.js'
import { RequestError } from './auth.js'
import { ranked, statistics } from './reports.js'
import { defaultId, isEvent, reportParticipations } from './journey.js'

export function filteredReport(state: State, filters: { modo?: string; quizId?: string; turmaId?: string; situacao?: string; jornadaId?: string }) {
  const { modo = 'todos', quizId = '', turmaId = '', situacao = 'todos', jornadaId = '' } = filters
  if (!Object.keys(reportStatus).includes(situacao)) throw new RequestError(400, 'Situação inválida.')
  const quizzes = new Map(state.quizzes.map(q => [q.id, q]))
  const turmas = new Map(state.turmas.map(t => [t.id, t]))
  const journeys = new Map(state.jornadas.map(j => [j.id, j]))
  const journey = journeys.get(jornadaId)
  if (jornadaId && (!journey || turmaId || modo === 'evento')) throw new RequestError(400, 'Jornada incompatível com os filtros.')
  if (!['todos', 'evento', 'jornada'].includes(modo)) throw new RequestError(400, 'Modo inválido.')
  if (quizId && !state.quizzes.some(q => q.id === quizId)) throw new RequestError(404, 'Quiz não encontrado.')
  const turma = state.turmas.find(t => t.id === turmaId)
  if (turmaId && (!turma || (quizId && turma.quizId !== quizId) || modo === 'jornada')) throw new RequestError(400, 'Turma incompatível com os filtros.')
  // A origem é a da tentativa, mesmo que o quiz tenha sido reutilizado em outras trilhas.
  const origin = (p: Participation) => isEvent(p) ? undefined : journeys.get(p.jornadaId ?? defaultId)
  const items = state.respostas.filter(p => {
    if (p.demo || (quizId && p.quizId !== quizId) || (turmaId && p.turmaId !== turmaId)) return false
    if (modo !== 'todos' && modo !== (isEvent(p) ? 'evento' : 'jornada')) return false
    const j = origin(p)
    if (jornadaId && j?.id !== jornadaId) return false
    const q = quizzes.get(p.quizId)
    const deleted = !!(q?.excluido || q?.archivedAt)
    switch (situacao) {
      case 'ativos': return !deleted && !j?.excluido
      case 'excluidos': return deleted || !!j?.excluido
      case 'eventosExcluidos': return deleted && q?.modo === 'evento'
      case 'quizzesJornadasExcluidas': return (deleted && q?.modo === 'jornada') || !!j?.excluido
      case 'jornadasExcluidas': return !!j?.excluido
      default: return true
    }
  })
  const selected = reportParticipations(items, true)
  const rows = ranked(selected).map(p => {
    const j = origin(p)
    const q = quizzes.get(p.quizId)
    return {
      ...p, quiz: q ? quizLabel(q) : 'Quiz indisponível',
      turma: j ? journeyLabel(j) : turmas.get(p.turmaId ?? '')?.name ?? p.turmaNome ?? (isEvent(p) ? 'Evento sem turma identificada' : 'Jornada'),
    }
  })
  const quiz = quizzes.get(quizId)
  const analise = quiz ? analyzeQuestions(state, items, turma?.snapshot ?? quiz) : undefined
  const title = [
    'Modo: ' + modo, 'Quiz: ' + (quiz ? quizLabel(quiz) : 'Todos'),
    'Turma: ' + (turma?.name ?? 'Todas'), 'Jornada: ' + (journey ? journeyLabel(journey) : 'Todas'),
    'Situação: ' + reportStatus[situacao as keyof typeof reportStatus],
  ].join(' | ')
  return { rows, analise, stats: statistics(selected), title }
}

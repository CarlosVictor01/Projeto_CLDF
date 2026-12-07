import type { State } from './model'
import { RequestError } from './auth'
import { ranked, statistics } from './reports'
import { reportParticipations } from './journey'

export function filteredReport(state: State, filters: { modo?: string; quizId?: string; turmaId?: string }) {
  const { modo = 'todos', quizId = '', turmaId = '' } = filters
  if (!['todos', 'evento', 'jornada'].includes(modo)) throw new RequestError(400, 'Modo inválido.')
  if (quizId && !state.quizzes.some(q => q.id === quizId)) throw new RequestError(404, 'Quiz não encontrado.')
  const turma = state.turmas.find(t => t.id === turmaId)
  if (turmaId && (!turma || (quizId && turma.quizId !== quizId) || modo === 'jornada')) throw new RequestError(400, 'Turma incompatível com os filtros.')
  const items = state.respostas.filter(p => !p.demo && (!quizId || p.quizId === quizId) && (!turmaId || p.turmaId === turmaId) && (modo === 'todos' || (modo === 'evento' ? p.turmaId !== null : p.turmaId === null)))
  const selected = reportParticipations(items)
  const rows = ranked(selected).map(p => ({ ...p, turma: p.turmaId ? state.turmas.find(t => t.id === p.turmaId)!.name : 'Jornada', quiz: state.quizzes.find(q => q.id === p.quizId)!.title }))
  return { rows, stats: statistics(selected), title: `Modo: ${modo} | Quiz: ${state.quizzes.find(q => q.id === quizId)?.title || 'Todos'} | Turma: ${turma?.name || 'Todas'}` }
}

import type { State, Participation } from './model'

export function reportParticipations(items: Participation[]) {
  const best = new Map<string, Participation>()
  for (const p of items.filter(p => p.turmaId === null)) {
    const key = p.participantId + ':' + p.quizId
    const previous = best.get(key)
    if (!previous || (p.status === 'completed' && (previous.status !== 'completed' || p.correct > previous.correct))) best.set(key, p)
  }
  return [...items.filter(p => p.turmaId !== null), ...best.values()]
}

export function journeyStages(state: State, participantId: string) {
  let unlocked = true
  // Persisted array order is creation order, including legacy records without dates.
  return state.quizzes.filter(q => !q.archivedAt && (q.modo || 'jornada').trim().toLowerCase() === 'jornada').map(q => {
    const attempts = state.respostas.filter(p => p.participantId === participantId && p.quizId === q.id && !p.demo)
    const done = attempts.filter(p => p.status === 'completed')
    const bestCorrect = Math.min(q.questions.length, Math.max(0, ...done.map(p => p.correct)))
    const total = q.questions.length
    const mastered = total > 0 && bestCorrect === total
    const status = mastered ? 'completed' : unlocked ? 'current' : 'locked'
    if (!mastered) unlocked = false
    return { id: q.id, code: q.id, title: q.title, theme: q.theme, name: 'Jornada', status,
      bestCorrect, total, percent: Math.round(bestCorrect / total * 100), xp: bestCorrect * 16,
      maxXp: total * 16, attempted: done.length > 0 }
  })
}

// Score (xp) remains unchanged for event reports. xpEarned is the profile credit.
// Completion order determines earned XP; unknown dates retain the original array order.
export function refreshJourneyRecords(state: State) {
  const best = new Map<string, number>()
  const chronological = [...state.respostas].sort((a, b) => (a.completedAt || '').localeCompare(b.completedAt || ''))
  for (const p of chronological) {
    if (p.status !== 'completed' || p.demo) continue
    const quiz = state.quizzes.find(q => q.id === p.quizId)
    if (quiz?.modo !== 'jornada' && p.turmaId !== null) continue
    const key = p.participantId + ':' + p.quizId
    const previous = best.get(key) || 0
    const correct = Math.min(p.correct, quiz?.questions.length ?? p.total)
    p.xpEarned = Math.max(0, correct - previous) * 16
    p.melhorAcerto = Math.max(previous, correct)
    best.set(key, p.melhorAcerto)
  }
}

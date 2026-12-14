import type { Participation, Quiz, State } from "./model.js"
import { isEvent } from "./journey.js"

function questionsFor(quiz: Quiz) {
  return quiz.questions.map((q, index) => ({
    questionId: q.id, numero: index + 1, versao: quiz.version, enunciado: q.text,
    totalRespostas: 0, totalAcertos: 0, totalErros: 0, percentualErro: 0,
    distribuicaoAlternativas: q.options.map((texto, i) => ({
      letra: String.fromCharCode(65 + i), texto, correta: i === q.correct,
      quantidade: 0, percentual: 0,
    })),
  }))
}

export function analyzeQuestions(state: State, items: Participation[], quiz: Quiz) {
  // Filtered to a single quiz. Unknown historical dates retain file order.
  const attempts = items.filter(p => p.status === "completed")
    .sort((a,b) => (a.completedAt ?? "").localeCompare(b.completedAt ?? ""))
  const seen = new Set<string>()
  const groups = new Map<number, ReturnType<typeof questionsFor>>()
  const sessions = new Map(state.turmas.map(t => [t.id, t.snapshot]))
  let semDetalhamento = 0
  for (const p of attempts) {
    if (!isEvent(p)) {
      if (p.primeiraTentativa === false || seen.has(p.participantId)) continue
      seen.add(p.participantId)
    }
    const snapshot = p.turmaId ? sessions.get(p.turmaId) : p.snapshot
    const source = snapshot ?? quiz
    const questions = groups.get(source.version) ?? questionsFor(source)
    groups.set(source.version, questions)
    const details = Array.isArray(p.respostasDetalhadas) && p.respostasDetalhadas.length ? p.respostasDetalhadas :
      (p.answers ?? []).map(a => ({ questionId: a.questionId, alternativaEscolhida: a.selected, correta: a.correct }))
    const counted = new Set<string>()
    for (const answer of details) {
      const question = questions.find(q => q.questionId === answer.questionId)
      const choice = question?.distribuicaoAlternativas[answer.alternativaEscolhida]
      if (!question || !choice || choice.correta !== answer.correta || counted.has(question.questionId)) continue
      counted.add(question.questionId)
      choice.quantidade++
      question.totalRespostas++
      if (answer.correta) question.totalAcertos++
      else question.totalErros++
    }
    if (!counted.size || counted.size < details.length || (!p.partial && counted.size < p.total)) semDetalhamento++
  }
  if (!groups.size) groups.set(quiz.version, questionsFor(quiz))
  const questoes = Array.from(groups.values()).flat()
  for (const q of questoes) {
    if (!q.totalRespostas) continue
    q.percentualErro = Math.round(100 * q.totalErros / q.totalRespostas)
    for (const option of q.distribuicaoAlternativas)
      option.percentual = Math.round(100 * option.quantidade / q.totalRespostas)
  }
  return { questoes, semDetalhamento, variasVersoes: groups.size > 1 }
}

export type QuestionAnalysis = ReturnType<typeof analyzeQuestions>

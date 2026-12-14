import type { Account } from "./auth"
export type Question = {
  id: string
  text: string
  options: string[]
  correct: number
  explanation: string
}
type SoftDelete = { excluido?: boolean; excluidoEm?: string }
export type Quiz = SoftDelete & {
  restrito?: boolean
  modo: "evento" | "jornada"
  id: string
  title: string
  theme: string
  description: string
  version: number
  questions: Question[]
  createdAt: string | null
  updatedAt: string | null
  archivedAt: string | null
}
export type Turma = {
  id: string
  quizId: string
  code: string
  name: string
  date: string | null
  status: "open" | "closed"
  snapshot: Quiz
  createdAt: string | null
  closedAt: string | null
  demo: boolean
}
export type Participant = Account & { jornadasDesbloqueadas: string[]; createdAt: string | null; demo?: boolean }
export type Answer = {
  questionId: string
  selected: number
  correct: boolean
  answeredAt: string | null
}
export type Participation = {
  id: string
  participantId: string
  quizId: string
  jornadaId?: string
  snapshot?: Quiz
  turmaId: string | null
  turmaNome?: string
  name: string
  enrolledAt: string | null
  startedAt: string | null
  completedAt: string | null
  tempoMs?: number
  tempoSegundos?: number
  status: "enrolled" | "started" | "completed"
  answers: Answer[]
  modo?: "evento" | "jornada"
  respostasDetalhadas?: { questionId: string; alternativaEscolhida: number; correta: boolean }[]
  correct: number
  total: number
  xp: number
  primeiraTentativa?: boolean
  xpEarned?: number
  melhorAcerto?: number
  melhorPercentual?: number
  partial?: boolean
  demo: boolean
}
export type Jornada = SoftDelete & {
  id: string
  titulo: string
  descricao: string
  tipo: "padrao" | "restrita"
  codigoAcesso?: string
  quizIds: string[]
  ativa: boolean
}
export type State = {
  jornadas: Jornada[]
  administradores: Administrator[]
  quizzes: Quiz[]
  turmas: Turma[]
  participantes: Participant[]
  respostas: Participation[]
}
export type Administrator = Pick<Account, "id" | "salt" | "hash"> & {
  username: string
  createdAt: string
}

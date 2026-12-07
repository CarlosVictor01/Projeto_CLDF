import type { Account } from "./auth"
export type Question = {
  id: string
  text: string
  options: string[]
  correct: number
  explanation: string
}
export type Quiz = {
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
export type Participant = Account & { createdAt: string | null; demo?: boolean }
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
  snapshot?: Quiz
  turmaId: string | null
  name: string
  enrolledAt: string | null
  startedAt: string | null
  completedAt: string | null
  status: "enrolled" | "started" | "completed"
  answers: Answer[]
  correct: number
  total: number
  xp: number
  xpEarned?: number
  melhorAcerto?: number
  demo: boolean
}
export type State = {
  quizzes: Quiz[]
  turmas: Turma[]
  participantes: Participant[]
  respostas: Participation[]
}

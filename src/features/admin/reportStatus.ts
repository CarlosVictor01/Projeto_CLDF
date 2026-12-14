export const reportStatus = {
  todos: "Todos (Ativos e Excluídos)",
  ativos: "Apenas ativos",
  excluidos: "Todos os excluídos (Eventos e Jornadas)",
  eventosExcluidos: "Quizzes de Eventos excluídos",
  quizzesJornadasExcluidas: "Quizzes de Jornadas excluídas",
  jornadasExcluidas: "Jornadas excluídas",
}

export const quizLabel = (q: { title: string; excluido?: boolean }) =>
  q.title + (q.excluido ? " (Excluído)" : "")
export const journeyLabel = (j: { titulo: string; excluido?: boolean }) =>
  j.titulo + (j.excluido ? " (Excluída)" : "")

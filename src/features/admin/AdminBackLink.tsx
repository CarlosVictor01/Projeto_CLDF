import { Link } from "react-router"
import { routes } from "@/routes"

export function AdminBackLink({ toQuizzes = false }: { toQuizzes?: boolean }) {
  return (
    <Link className="inline-block py-2 font-bold text-cldf-blue" to={toQuizzes ? "/admin/quizzes" : routes.admin}>
      {toQuizzes ? "← Voltar para Quizzes" : "← Voltar"}
    </Link>
  )
}

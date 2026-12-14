import TurmaPage from "./features/admin/TurmaPage"
import Jornadas from "./features/admin/Jornadas"
import { routes } from "@/routes"
import {
  Link,
  RouterProvider,
  useRouteError,
  createBrowserRouter,
  Navigate,
} from "react-router"
import ParticipantHome from "./features/learning/ParticipantHome"
import CriarQuiz from "./features/admin/CriarQuiz"
import AdminDashboard from "./features/admin/AdminDashboard"

import { PublishedQuizzes } from "./features/admin/PublishedQuizzes"
import Participar, { type PublishedQuiz } from "./features/quiz/Participar"
import { request } from "./features/quiz/api"

import Login, { protect, adminLoginLoader } from "./features/auth/Login"
const participant = protect("participante")
const admin = protect("admin")

function EventAccessError() {
  const error = useRouteError()
  return (
    <main className="p-6">
      <h1>Não foi possível abrir o quiz.</h1>
      <p role="alert">{error instanceof Error && !(error instanceof TypeError)
        ? error.message : "Confira o link e a conexão com o servidor."}</p>
      <Link to="/">Voltar ao início</Link>
    </main>
  )
}

const createRouter = createBrowserRouter
const router = createRouter([
  { path: "/login", element: <Login key="participante" /> },
  {
    path: "/admin/login",
    loader: adminLoginLoader,
    element: <Login key="admin" admin />,
  },
  {
    path: "/participar/:id",
    Component: Participar,
    loader: async (args) => {
      await participant(args)
      return request<PublishedQuiz>(
        "/api/acesso/" + encodeURIComponent(args.params.id ?? "") + "/inscricao",
        {},
      )
    },
    errorElement: <EventAccessError />,
  },
  { path: "/jornada/:id", Component: Participar, loader: async args => { await participant(args); return request<PublishedQuiz>("/api/jornada/" + args.params.id + "/inscricao", { jornadaId: new URL(args.request.url).searchParams.get("trilha") ?? undefined }) }, errorElement: <main className="p-6">Etapa indisponível. <Link to="/jornada">Voltar à Jornada</Link></main> },
  { path: routes.evento, loader: participant, element: <ParticipantHome page="Evento" /> },
  { path: routes.inicio, loader: participant, element: <ParticipantHome /> },
  {
    path: routes.jornada,
    loader: participant,
    element: <ParticipantHome page="Jornada" />,
  },
  { path: routes.desafio, element: <Navigate to="/jornada" replace /> },
  { path: routes.resultado, element: <Navigate to="/progresso" replace /> },
  {
    path: routes.progresso,
    loader: participant,
    element: <ParticipantHome page="Progresso" />,
  },
  { path: "/admin/jornadas", loader: admin, Component: Jornadas },
  { path: "/admin/quizzes/turma/:turmaId/qr", loader: admin, element: <TurmaPage /> },
  { path: "/admin/quizzes/turma/:turmaId/ranking", loader: admin, element: <TurmaPage ranking /> },
  { path: "/admin/quizzes", loader: admin, Component: PublishedQuizzes },
  { path: routes.admin, loader: admin, Component: AdminDashboard },
  { path: routes.criarQuiz, loader: admin, Component: CriarQuiz },
  { path: "/admin/quizzes/:id/editar", loader: admin, Component: CriarQuiz },
])

export default function App() {
  return <RouterProvider router={router} />
}

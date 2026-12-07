import { routes } from "@/routes"
import {
  Link,
  RouterProvider,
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
        "/api/acesso/" + args.params.id + "/inscricao",
        {},
      )
    },
    errorElement: (
      <main className="p-6">
        <h1>Não foi possível abrir o quiz.</h1>
        <p>Confira o link e a conexão com o servidor.</p>
        <Link to="/">Voltar ao início</Link>
      </main>
    ),
  },
  { path: "/jornada/:id", Component: Participar, loader: async args => { await participant(args); return request<PublishedQuiz>("/api/jornada/" + args.params.id + "/inscricao", {}) } },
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
  { path: "/admin/quizzes", loader: admin, Component: PublishedQuizzes },
  { path: routes.admin, loader: admin, Component: AdminDashboard },
  { path: routes.criarQuiz, loader: admin, Component: CriarQuiz },
  { path: "/admin/quizzes/:id/editar", loader: admin, Component: CriarQuiz },
])

export default function App() {
  return <RouterProvider router={router} />
}

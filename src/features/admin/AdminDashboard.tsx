import { AdminBackLink } from "./AdminBackLink"
import { ReportsPanel } from "./ReportsPanel"
import { routes } from '@/routes'
import { ArrowRightIcon, QuizIcon } from './icons'
import { useLocation, useNavigate } from 'react-router'



import { Header } from "../../components/Header"

export default function AdminDashboard() {
  const navigate = useNavigate()
  const reportsOpen = useLocation().hash === "#relatorios"

  return (
    <div className="min-h-screen bg-cldf-bg font-body text-slate-900">
      <Header role="admin" />

      {reportsOpen ? (
        <main id="reports-panel" className="mx-auto max-w-4xl space-y-5 px-4 py-6">
          <AdminBackLink />
          <h1 className="font-display text-3xl font-black text-cldf-blue">Relatórios</h1>
          <ReportsPanel />
        </main>
      ) : (
      <main className="mx-auto max-w-4xl px-5 py-8">
        <div className="mb-7"><p className="font-display text-sm font-extrabold uppercase tracking-widest text-cldf-blue">Gestão de conteúdo</p><h1 className="mt-2 font-display text-3xl font-black text-slate-900 sm:text-4xl">Central do administrador</h1><p className="mt-3 text-sm leading-relaxed text-slate-600">Crie e organize experiências educativas para as jornadas de cidadania.</p></div>
        <section className="rounded-3xl border border-blue-100 bg-white p-5 shadow-xl shadow-blue-900/10 sm:p-7">
          <div className="mb-6">
            <p className="m-0 font-display text-xs font-extrabold uppercase tracking-widest text-cldf-blue-mid">Ações rápidas</p>
            <h2 className="mb-0 mt-1 font-display text-xl font-black text-cldf-blue">O que você deseja fazer?</h2>
          </div>

          <div className="space-y-3">
            {[
              { path: routes.criarQuiz, title: 'Criar novo quiz', description: 'Adicione um título, perguntas, opções e defina as respostas corretas.' },
              { path: '/admin/quizzes', title: 'Quizzes publicados', description: 'Gere o QR Code e acompanhe os inscritos e o ranking de cada turma.' },
              { path: '/admin/jornadas?nova=1', title: 'Criar nova jornada', description: 'Organize quizzes em uma trilha restrita e compartilhe o código ou QR Code.' },
              { path: '/admin/jornadas', title: 'Jornadas Cadastradas', description: 'Visualize as jornadas criadas, copie códigos de acesso e baixe os QR Codes.' },
              { path: '#relatorios', title: 'Relatórios', description: 'Exporte CSV e PDF com filtros por modo, quiz e turma.' },
            ].map(action => (
              <button
                key={action.path}
                  type="button"
                onClick={() => {
                  window.scrollTo(0, 0)
                  navigate(action.path)
                }}
                className="group flex w-full items-center gap-4 rounded-3xl border-2 border-blue-100 bg-gradient-to-br from-white to-blue-50 p-5 text-left transition hover:-translate-y-0.5 hover:border-cldf-blue-mid hover:shadow-lg focus:outline-none focus:ring-4 focus:ring-blue-100 sm:p-6"
              >
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-cldf-blue text-white shadow-lg shadow-blue-900/20 transition group-hover:bg-cldf-blue-mid">
                  <QuizIcon />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="m-0 font-display text-lg font-black text-cldf-blue">{action.title}</h3>
                  <p className="mb-0 mt-1 text-sm font-medium leading-relaxed text-slate-500">
                    {action.description}
                  </p>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-cldf-blue-mid shadow-sm transition group-hover:translate-x-1">
                  <ArrowRightIcon />
                </div>
              </button>
            ))}
          </div>
        </section>


      </main>
      )}
    </div>
  )
}

import { Link } from 'react-router'
import CLDFLogo from './CLDFLogo'
import { Logout } from '../features/auth/Login'

export function Header({ role }: { role: 'admin' | 'participante' }) {
  return <header className="w-full bg-gradient-to-br from-cldf-blue-dark to-cldf-blue-mid text-white shadow-sm">
    <div className="flex w-full items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
      <CLDFLogo />
      <nav aria-label={role === 'admin' ? 'Ações administrativas' : 'Ações do participante'} className="flex shrink-0 items-center gap-2 sm:gap-3">
        {role === 'admin' && <Link to="/admin" className="cursor-pointer rounded-lg border border-white/40 px-3 py-2 text-sm font-bold transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white">Central</Link>}
        <Logout role={role} />
      </nav>
    </div>
  </header>
}

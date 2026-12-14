import logo from '../../../icon/icon.jpg'
import campus from './campus.svg'
import plenary from './plenary.svg'
import { useState, type FormEvent } from 'react'
import { Link, redirect, useNavigate, useSearchParams, type LoaderFunctionArgs } from 'react-router'
import { request } from '../quiz/api'

type Role = 'admin' | 'participante'
function loginPath(role: Role) { return role === 'admin' ? '/admin/login' : '/login' }

export function protect(role: Role) {
  return async ({ request: navigation }: LoaderFunctionArgs) => {
    const status = await request<Record<Role, boolean>>('/api/auth/session')
    if (role === 'admin' && status.participante) throw redirect('/')
    if (!status[role]) {
      const url = new URL(navigation.url)
      throw redirect(loginPath(role) + '?voltar=' + encodeURIComponent(url.pathname + url.search))
    }
    return null
  }
}

export async function adminLoginLoader() {
  const status = await request<Record<Role, boolean>>('/api/auth/session')
  if (status.participante) throw redirect('/')
  return null
}

export function Logout({ role }: { role: Role }) {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  async function leave() {
    try {
      await request('/api/auth/logout', { role })
      navigate(loginPath(role), { replace: true })
    } catch { setError('Falha ao sair. Tente novamente.') }
  }
  return <span><button className="cursor-pointer rounded-lg border px-3 py-2 text-sm font-bold transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-current" onClick={leave}>Sair</button>{error && <span role="alert">{error}</span>}</span>
}

export default function Login({ admin = false }: { admin?: boolean }) {
  const [register, setRegister] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [params] = useSearchParams()
  const navigate = useNavigate()
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    setError('')
    try {
      await request('/api/auth/' + (admin ? (register ? 'admin/register' : 'admin') : register ? 'register' : 'login'), data)
      const requested = params.get('voltar') || (admin ? '/admin' : '/')
      const target = new URL(requested, location.origin)
      navigate(target.origin === location.origin ? target.pathname + target.search : admin ? '/admin' : '/', { replace: true })
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível entrar.') }
    finally { setBusy(false) }
  }
  const inputClass = 'mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-normal focus:border-blue-600 focus:outline-2 focus:outline-blue-200'
  return <main className="relative isolate grid min-h-dvh place-items-center overflow-hidden bg-sky-100 px-4 py-8 font-body text-slate-800">
    <img alt="" src={admin ? plenary : campus}
      className={'pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover object-center ' + (admin ? 'blur-lg' : 'blur-md')} />
    <div aria-hidden="true" className={'pointer-events-none absolute inset-0 ' + (admin ? 'bg-slate-950/60' : 'bg-sky-50/70')} />
    <section className="relative z-10 w-full max-w-md rounded-3xl border border-white/80 bg-white/90 p-6 shadow-2xl backdrop-blur-md sm:p-8">
      <div className="mb-6 text-center">
        <div className="mb-5 flex items-center justify-center gap-3 font-display text-2xl font-black text-cldf-blue">
          <img src={logo} alt="CLDF" className="size-14 rounded-full object-cover shadow-sm" />
          {admin ? 'CLDF' : 'Jornada Cidadã'}
        </div>
        <span className={'inline-block rounded-full px-3 py-1.5 text-[11px] font-bold tracking-wide ' + (admin ? 'bg-slate-200 text-slate-800' : 'bg-emerald-100 text-emerald-900')}>
          {admin ? 'ACESSO RESTRITO • ADMINISTRADOR' : 'ÁREA DO PARTICIPANTE'}
        </span>
        <h1 className="mt-4 text-balance font-display text-2xl font-black leading-tight text-slate-900 sm:text-3xl">
          {register ? (admin ? 'Criar conta de administrador' : 'Criar conta') : admin ? 'Portal de Gestão de Quizzes' : 'Pronto para sua jornada?'}
        </h1>
        <p className="mt-2 text-slate-600">{admin ? 'Câmara Legislativa do Distrito Federal' : 'Aprenda, participe, transforme.'}</p>
      </div>
      <form onSubmit={submit} key={String(register)}><fieldset disabled={busy} className="min-w-0 space-y-4 font-semibold">
        {register && !admin && <label className="block">Nome<input className={inputClass} name="name" autoComplete="name" maxLength={100} required /></label>}
        {admin ? <label className="block">Usuário<input className={inputClass} name="username" autoComplete="username" required /></label> :
          <label className="block">E-mail<input className={inputClass} type="email" name="email" autoComplete="email" pattern="[^\s@]+@[^\s@]+\.[^\s@]+" title="Use um endereço como nome@exemplo.com" maxLength={254} required /></label>}
        <label className="block">Senha<input className={inputClass} type="password" name="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 6 : 1} maxLength={128} required /></label>
        {register && <p className="text-sm">Use pelo menos 6 caracteres na senha.</p>}
        {admin && register && <>
          <label className="block">Confirmar senha<input className={inputClass} type="password" name="confirmation" autoComplete="new-password" maxLength={128} required /></label>
          <label className="block">Senha do administrador principal<input className={inputClass} name="authorization" type="password" autoComplete="off" required /></label>
          <p className="text-sm font-normal text-slate-600">O administrador principal deve digitar a própria senha para autorizar este cadastro.</p>
        </>}
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <button className={'w-full rounded-xl p-3.5 font-bold text-white transition-colors disabled:opacity-60 ' + (admin ? 'bg-slate-900 hover:bg-slate-800' : 'bg-emerald-700 hover:bg-emerald-800')}>
          {busy ? 'Aguarde…' : register ? 'Cadastrar e entrar' : admin ? 'Entrar no Painel' : 'Entrar'}
        </button>
      </fieldset></form>
      <button disabled={busy} className="mt-3 w-full py-2 font-bold text-cldf-blue hover:underline" onClick={() => { setError(''); setRegister(!register) }}>{register ? 'Já tenho conta' : 'Criar conta'}</button>
      <Link className="mt-4 block border-t border-slate-200 pt-5 text-center text-sm text-slate-600 underline underline-offset-4 hover:text-cldf-blue" to={admin ? '/login' : '/admin/login'}>{admin ? 'É participante? Voltar para a jornada' : 'É administrador? Acesse o portal administrativo'}</Link>
    </section>
  </main>
}

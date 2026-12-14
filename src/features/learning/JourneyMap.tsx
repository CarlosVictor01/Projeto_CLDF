import { Link } from 'react-router'
import type { SVGProps } from 'react'
function Icon({ kind, ...props }: SVGProps<SVGSVGElement> & { kind: 'check' | 'lock' | 'pin' | 'flag' }) {
 return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
  {kind === 'check' ? <><circle cx="12" cy="12" r="9" /><path d="m7 12 3 3 7-7" /></> : kind === 'lock' ? <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></> : kind === 'pin' ? <><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="3" /></> : <path d="M5 22V3m0 0h14l-4 5 4 5H5" />}
 </svg>
}
export type JourneyStage = {
 jornadaId: string; id: string; title: string; theme: string; status: string; bestCorrect: number
 total: number; percent: number; xp: number; maxXp: number; attempted: boolean; inProgress: boolean
}
export function JourneyMap({ stages }: { stages: JourneyStage[] }) {
 const complete = stages.length > 0 && stages.every(s => s.status === 'completed')
 return <section aria-label="Mapa da Jornada" className="pb-8">
  <p className="mb-6 text-slate-600">Acerte 100% para abrir o próximo caminho. Nas retentativas, ganhe XP apenas pela melhoria do seu resultado.</p>
  <ol>{stages.map((s, i) => {
   const link = '/jornada/' + s.id + (s.jornadaId === 'jornada-padrao' ? '' : '?trilha=' + s.jornadaId)
   const current = s.status === 'current', mastered = s.status === 'completed'
   return <li key={s.id} aria-current={current ? 'step' : undefined}>
    {i > 0 && <svg aria-hidden="true" viewBox="0 0 100 32" className="mx-auto h-12 w-2/3" preserveAspectRatio="none"><path d={i % 2 ? 'M 30 0 C 30 16 70 16 70 32' : 'M 70 0 C 70 16 30 16 30 32'} fill="none" stroke={stages[i-1].status === 'completed' ? '#059669' : '#cbd5e1'} strokeWidth="2" strokeDasharray={stages[i-1].status === 'completed' ? undefined : '3 3'} /></svg>}
    <article className={'rounded-3xl border-2 p-5 shadow-sm ' + (i % 2 ? 'ml-6 sm:ml-20 ' : 'mr-6 sm:mr-20 ') + (current ? 'border-cldf-blue bg-blue-50' : mastered ? 'border-emerald-300 bg-white' : 'border-slate-200 bg-slate-100 text-slate-600')}>
     <div className="mb-3 flex items-center gap-3">
      <span aria-hidden="true" className={'grid size-12 shrink-0 place-items-center rounded-full ' + (current ? 'bg-cldf-blue text-white ring-4 ring-blue-200 motion-safe:animate-pulse' : mastered ? 'bg-emerald-600 text-white' : 'bg-slate-200')}>{current ? <Icon kind="pin" /> : mastered ? <Icon kind="check" /> : <Icon kind="lock" />}</span>
      <div><p className="text-xs font-bold uppercase">Etapa {i+1}{current ? ' · Você está aqui' : ''}</p><h2 className="font-display text-lg font-bold">{s.title}</h2></div>
     </div>
     <p className="mb-3 text-sm">{s.theme}</p>
     {mastered ? <><p className="font-bold text-emerald-800">100% • {s.xp}/{s.maxXp} XP</p><Link className="mt-3 inline-block py-2 font-semibold text-cldf-blue underline" to={link}>Revisar conteúdo</Link></> : !current ? <p className="text-sm">Conclua a etapa anterior com 100% para desbloquear.</p> : <>
      <p className="font-semibold">{s.percent}% concluído{s.attempted && <> — {s.total-s.bestCorrect === 1 ? 'falta 1 acerto' : 'faltam '+(s.total-s.bestCorrect)+' acertos'} para avançar</>}</p>
      <progress className="my-3 w-full accent-emerald-600" aria-label="Melhor aproveitamento da etapa" value={s.bestCorrect} max={s.total} />
      <p className="text-sm">{s.xp}/{s.maxXp} XP conquistados</p>
      <Link className="mt-4 block rounded-xl bg-cldf-blue p-4 text-center font-bold text-white" to={link}>{s.inProgress ? 'Retomar quiz' : s.attempted ? 'Tentar 100% novamente' : 'Iniciar'}</Link>
     </>}
    </article>
   </li>
  })}</ol>
  {!!stages.length && <div className={'mx-auto mt-8 rounded-3xl border-2 p-6 text-center '+(complete ? 'border-emerald-400 bg-emerald-50 text-emerald-900' : 'border-dashed border-slate-300 text-slate-500')}>
   {complete ? <Icon kind="pin" className="mx-auto mb-2" aria-label="Você está aqui" /> : <Icon kind="flag" className="mx-auto mb-2" aria-hidden="true" />}
   <h2 className="text-xl font-bold">{complete ? 'Jornada Cidadã Concluída' : 'Seu próximo grande marco'}</h2><p>{complete ? 'Todas as etapas com 100%. Parabéns pela conquista!' : 'Complete a trilha e fortaleça sua cidadania.'}</p>
  </div>}
 </section>
}

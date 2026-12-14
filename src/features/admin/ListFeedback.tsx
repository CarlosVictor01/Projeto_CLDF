export function ModeBadge({ mode }: { mode: 'evento' | 'jornada' }) {
  return <span className={'inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ' +
    (mode === 'evento' ? 'bg-sky-100 text-sky-800 border-sky-200' : 'bg-emerald-100 text-emerald-800 border-emerald-200')}>
    {mode === 'evento' ? 'Evento' : 'Jornada'}
  </span>
}

export function EmptyState({ children }: { children: string }) {
  return <div role="status" className="my-4 rounded-2xl border-2 border-dashed border-slate-300 bg-white/70 p-8 text-center text-sm text-slate-600">
    <svg aria-hidden="true" className="mx-auto mb-3 size-9 text-slate-500" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round">
      <circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6"/>
    </svg>
    {children}
  </div>
}

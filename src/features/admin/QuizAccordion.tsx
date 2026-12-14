import { ModeBadge } from './ListFeedback'
import { useState, type ReactNode } from 'react'

export function QuizAccordion({mode, title, theme, badge, initialOpen = false, children}: {mode: 'evento' | 'jornada'; title: string; theme: string; badge: string; initialOpen?: boolean; children: ReactNode}) {
  const [open, setOpen] = useState(initialOpen)
  return <details open={open} onToggle={e => setOpen(e.currentTarget.open)} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 sm:px-5 py-4 transition-colors hover:bg-slate-50/80 focus-visible:outline-2 focus-visible:outline-cldf-blue [&::-webkit-details-marker]:hidden">
      <span className="min-w-0 break-words"><ModeBadge mode={mode} /><span className="block font-semibold text-slate-800">{title}</span><span className="mt-1 block text-xs text-slate-500">{theme}</span></span>
      <span className="flex shrink-0 items-center gap-3"><span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-cldf-blue">{badge}</span><svg aria-hidden="true" className={'size-5 text-slate-500 transition-transform duration-200 ' + (open ? 'rotate-180' : '')} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg></span>
    </summary>
    <div className="border-t border-slate-100 bg-slate-50/50 p-4 sm:p-5">{children}</div>
  </details>
}

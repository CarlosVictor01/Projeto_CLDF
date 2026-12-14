import { NavLink } from 'react-router'
import { routes } from '@/routes'

const items = [
  { path: routes.inicio, icon: '🏠', label: 'Início' },
  { path: routes.jornada, icon: '🗺️', label: 'Jornada' },
  { path: routes.progresso, icon: '📊', label: 'Progresso' },
]

export function BottomNav({ onLeave }: { onLeave?: (path: string) => void }) {
  return (
    <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-40 grid h-[calc(5rem+env(safe-area-inset-bottom))] w-full grid-cols-3 border-t border-blue-100 bg-white pb-[env(safe-area-inset-bottom)]">
      {items.map(item => (
        <NavLink key={item.path} to={item.path} end
          onClick={event => {
            if (onLeave) {
              event.preventDefault()
              onLeave(item.path)
            }
          }}
          className="flex h-20 w-full min-w-0 flex-col items-center justify-center gap-[3px] rounded-xl font-display text-[11px] font-semibold text-gray-400 aria-[current=page]:font-extrabold aria-[current=page]:text-cldf-blue">
          {({ isActive }) => (
            <>
              <span aria-hidden="true" className="text-[22px]">{item.icon}</span>
              {item.label}
              <span className={"size-1 rounded-full " + (isActive ? "bg-cldf-blue" : "bg-transparent")} />
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}

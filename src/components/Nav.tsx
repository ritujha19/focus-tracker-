import type { View } from '../types'

const ITEMS: { id: View; label: string; icon: string }[] = [
  { id: 'dashboard', label: 'Today', icon: 'M3 11l9-8 9 8M5 10v10h14V10' },
  { id: 'week', label: 'Week', icon: 'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4' },
  { id: 'progress', label: 'Progress', icon: 'M5 20V11M12 20V4M19 20v-6' },
  { id: 'hackathon', label: 'Hackathon', icon: 'M5 21V4M5 4h12l-2 4 2 4H5' },
]
const SUN = 'M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4M12 8a4 4 0 100 8 4 4 0 000-8z'
const MOON = 'M21 13A9 9 0 1111 3a7 7 0 0010 10z'

interface Props {
  view: View
  onChange: (v: View) => void
  dark: boolean
  onToggleDark: () => void
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  )
}

export default function Nav({ view, onChange, dark, onToggleDark }: Props) {
  const side = (active: boolean) =>
    `flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors ${
      active ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800'
    }`

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-56 flex-col gap-2 border-r border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 md:flex">
        <p className="mb-4 px-3 text-lg font-extrabold">Focus Tracker</p>
        {ITEMS.map((i) => (
          <button key={i.id} onClick={() => onChange(i.id)} className={side(view === i.id)} aria-current={view === i.id ? 'page' : undefined}>
            <Icon d={i.icon} /> {i.label}
          </button>
        ))}
        <button onClick={onToggleDark} className={`${side(false)} mt-auto`}>
          <Icon d={dark ? SUN : MOON} /> {dark ? 'Light mode' : 'Dark mode'}
        </button>
      </aside>

      {/* Mobile bottom bar */}
      <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-slate-800 dark:bg-slate-900 md:hidden">
        {ITEMS.map((i) => (
          <button key={i.id} onClick={() => onChange(i.id)} aria-current={view === i.id ? 'page' : undefined}
            className={`flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${view === i.id ? 'text-teal-600' : 'text-slate-500'}`}>
            <Icon d={i.icon} /> {i.label}
          </button>
        ))}
        <button onClick={onToggleDark} className="flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-slate-500">
          <Icon d={dark ? SUN : MOON} /> {dark ? 'Light' : 'Dark'}
        </button>
      </nav>
    </>
  )
}

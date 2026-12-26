import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { BarChart3, CalendarDays, FolderKanban, LayoutDashboard, ListChecks, MoreHorizontal, RotateCcw, Settings, Sparkles, Target, Timer } from 'lucide-react'
import { useStore } from '../store'

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/tasks', label: 'My Tasks', icon: ListChecks, end: false },
  { to: '/focus', label: 'Focus Room', icon: Timer, end: false },
  { to: '/schedule', label: 'My Schedule', icon: CalendarDays, end: false },
  { to: '/projects', label: 'Projects', icon: FolderKanban, end: false },
  { to: '/restart', label: 'Restart', icon: RotateCcw, end: false },
  { to: '/insights', label: 'Insights', icon: BarChart3, end: false },
  { to: '/agent', label: 'Task agent', icon: Sparkles, end: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false },
]

export default function AppShell() {
  const { error, settings } = useStore()
  const nav = NAV.filter((n) => n.to !== '/projects' || settings.showProjects) // Projects can be switched off in Settings
  const PRIMARY = nav.slice(0, 4) // phones show four, the rest live under "More"
  const MORE = nav.slice(4)
  const { pathname } = useLocation()
  const [more, setMore] = useState(false)
  const moreActive = MORE.some((n) => pathname.startsWith(n.to))

  useEffect(() => {
    if (!more) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMore(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [more])

  const side = ({ isActive }: { isActive: boolean }) => `flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors ${isActive ? 'bg-accent text-accent-ink shadow-sm' : 'text-muted hover:bg-bg hover:text-ink'}`
  const tab = ({ isActive }: { isActive: boolean }) => `flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 px-1 text-center text-[11px] font-semibold leading-tight ${isActive ? 'text-accent' : 'text-muted'}`

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-10 hidden w-60 flex-col border-r border-line bg-surface p-4 shadow-xl shadow-slate-900/5 dark:shadow-black/20 md:flex">
        <div className="mb-7 flex items-center gap-3 px-2 text-lg font-extrabold">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10"><Target className="text-accent" size={22} aria-hidden /></span>
          Focus Tracker
        </div>
        <nav aria-label="Main" className="space-y-1">
          {nav.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} className={side}><Icon size={18} aria-hidden /> {label}</NavLink>)}
        </nav>
        <p className="mt-auto px-2 text-xs text-muted">Plan less. Start easier. Keep moving.</p>
      </aside>

      {more && (
        <>
          <button aria-label="Close menu" className="fixed inset-0 z-10 cursor-default md:hidden" onClick={() => setMore(false)} />
          <div role="menu" className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom))] right-2 z-20 w-52 rounded-2xl border border-line bg-surface p-2 shadow-lg md:hidden">
            {MORE.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} onClick={() => setMore(false)} className={side}><Icon size={18} aria-hidden /> {label}</NavLink>)}
          </div>
        </>
      )}

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur-xl md:hidden">
        {PRIMARY.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} onClick={() => setMore(false)} className={tab}><Icon size={20} aria-hidden /> {label}</NavLink>)}
        <button onClick={() => setMore((m) => !m)} aria-expanded={more} aria-haspopup="menu" className={`flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold leading-tight ${moreActive || more ? 'text-accent' : 'text-muted'}`}>
          <MoreHorizontal size={20} aria-hidden /> More
        </button>
      </nav>

      <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 md:ml-60 md:px-8 md:pb-10 md:pt-8 lg:mx-auto lg:pl-72">
        {error && <p role="alert" className="mb-4 rounded-xl border border-line bg-surface p-3 text-sm">{error}</p>}
        <Outlet />
      </main>
    </div>
  )
}

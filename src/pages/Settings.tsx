import { useStore } from '../store'
import type { ThemeChoice } from '../types'
import { Card, field } from '../components/ui'
import CategoryManager from '../components/CategoryManager'
import TimerSettings from '../components/TimerSettings'
import AccountCard from '../components/AccountCard'

const THEMES: ThemeChoice[] = ['light', 'dark', 'system']

export default function Settings() {
  const { settings, updateSettings } = useStore()
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Settings</h1>
      <Card title="Profile">
        <label className="block text-sm">Display name
          <input value={settings.name} onChange={(e) => updateSettings({ name: e.target.value })} placeholder="Optional" className={`${field} mt-1 max-w-sm`} />
        </label>
      </Card>
      <Card title="Account">
        <AccountCard />
      </Card>
      <Card title="Appearance">
        <div role="radiogroup" aria-label="Theme" className="flex max-w-sm gap-2">
          {THEMES.map((t) => (
            <button key={t} role="radio" aria-checked={settings.theme === t} onClick={() => updateSettings({ theme: t })}
              className={`min-h-[44px] flex-1 rounded-xl border px-3 text-sm font-semibold capitalize ${settings.theme === t ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-bg'}`}>{t}</button>
          ))}
        </div>
      </Card>
      <Card title="Focus">
        <label className="block text-sm">Default focus duration (minutes)
          <input type="number" min={1} max={180} value={settings.defaultFocusMin}
            onChange={(e) => { const n = parseInt(e.target.value, 10); if (n > 0) updateSettings({ defaultFocusMin: Math.min(n, 180) }) }}
            className={`${field} mt-1 max-w-[10rem]`} />
        </label>
        <p className="mt-2 text-xs text-muted">Used as the starting estimate for new tasks.</p>
      </Card>
      <Card title="Sections">
        <label className="flex min-h-[44px] items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5" checked={settings.showProjects} onChange={(e) => updateSettings({ showProjects: e.target.checked })} /> Show Projects</label>
        <p className="text-xs text-muted">Projects are optional. Turn this off if you only use tasks and a schedule. Your projects are kept.</p>
      </Card>
      <Card title="Timer and alerts">
        <TimerSettings />
      </Card>
      <Card title="Categories">
        <CategoryManager />
      </Card>
    </div>
  )
}

import type { Prefs } from '../hooks/usePrefs'
import { requestNotifyPermission, unlockAudio } from '../lib/alert'

interface Props { prefs: Prefs; onChange: (p: Partial<Prefs>) => void }
const row = 'flex min-h-[44px] items-center gap-3 text-sm'

export default function PrefsCard({ prefs, onChange }: Props) {
  return (
    <section aria-label="Preferences" className="space-y-2 rounded-3xl bg-white p-4 shadow-sm dark:bg-slate-900">
      <h2 className="font-extrabold">Preferences</h2>
      <label className={row}>
        <input type="checkbox" className="h-5 w-5" checked={prefs.scheduledEnabled} onChange={(e) => onChange({ scheduledEnabled: e.target.checked })} />
        Show scheduled weekly tasks
      </label>
      <p className="text-xs text-slate-500 dark:text-slate-400">Turn off to see only your one-time tasks. Nothing is deleted.</p>
      <label className={row}>
        <input type="checkbox" className="h-5 w-5" checked={prefs.reminderEnabled}
          onChange={(e) => { if (e.target.checked) { unlockAudio(); void requestNotifyPermission() } onChange({ reminderEnabled: e.target.checked }) }} />
        Daily reminder
      </label>
      {prefs.reminderEnabled && (
        <label className={row}>
          Remind me at
          <input type="time" value={prefs.reminderTime} onChange={(e) => e.target.value && onChange({ reminderTime: e.target.value })}
            className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-950" />
        </label>
      )}
      <p className="text-xs text-slate-500 dark:text-slate-400">Reminders appear while the app is open. A browser can’t wake itself when it’s closed.</p>
    </section>
  )
}

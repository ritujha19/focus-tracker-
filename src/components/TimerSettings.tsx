import { useState } from 'react'
import { useStore } from '../store'
import { notificationState, requestNotifyPermission, testAlert, unlockAudio } from '../lib/alert'
import { Button, field } from './ui'

function Num({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <label className="block text-sm">{label}
      <input type="number" min={min} max={max} value={value} className={`${field} mt-1 max-w-[8rem]`}
        onChange={(e) => { const n = parseInt(e.target.value, 10); if (n >= min) onChange(Math.min(n, max)) }} />
    </label>
  )
}

export default function TimerSettings() {
  const { settings, updateSettings } = useStore()
  const [, refresh] = useState(0)
  const perm = notificationState()
  const status = { granted: 'On', denied: 'Blocked in browser settings', default: 'Not enabled yet', unsupported: 'Not supported here' }[perm]
  const row = 'flex min-h-[44px] items-center gap-3 text-sm'
  return (
    <div className="space-y-3">
      <label className={row}><input type="checkbox" className="h-5 w-5" checked={settings.pomodoro} onChange={(e) => updateSettings({ pomodoro: e.target.checked })} /> Pomodoro mode (focus, short break, long break)</label>
      <div className="flex flex-wrap gap-4">
        <Num label="Short break (min)" value={settings.shortBreakMin} min={1} max={60} onChange={(n) => updateSettings({ shortBreakMin: n })} />
        <Num label="Long break (min)" value={settings.longBreakMin} min={1} max={120} onChange={(n) => updateSettings({ longBreakMin: n })} />
        <Num label="Long break every (sessions)" value={settings.longBreakEvery} min={2} max={10} onChange={(n) => updateSettings({ longBreakEvery: n })} />
      </div>
      <label className={row}><input type="checkbox" className="h-5 w-5" checked={settings.soundOn} onChange={(e) => updateSettings({ soundOn: e.target.checked })} /> Play a sound when a timer ends</label>
      <p className="text-sm">Notifications: <strong>{status}</strong></p>
      <div className="flex flex-wrap gap-2">
        {perm === 'default' && <Button variant="ghost" onClick={() => { unlockAudio(); void requestNotifyPermission().then(() => refresh((n) => n + 1)) }}>Enable notifications</Button>}
        <Button variant="ghost" onClick={testAlert}>Test sound and notification</Button>
      </div>
      {!window.isSecureContext && <p className="text-sm text-amber-700 dark:text-amber-300">Browsers only allow notifications on https or localhost. Sound still works.</p>}
      <p className="text-xs text-muted">Keep the app open for alerts. A locked phone can freeze the page, and the alert then appears when you return.</p>
    </div>
  )
}

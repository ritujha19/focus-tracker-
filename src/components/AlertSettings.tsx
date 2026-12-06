import { useState } from 'react'
import { notificationState, requestNotifyPermission, testAlert, unlockAudio } from '../lib/alert'

const btn = 'min-h-[44px] rounded-xl px-4 text-sm font-semibold bg-slate-200 text-slate-800 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'

export default function AlertSettings({ soundOn, onToggleSound }: { soundOn: boolean; onToggleSound: () => void }) {
  const [, refresh] = useState(0) // re-read the permission after the browser prompt closes
  const perm = notificationState()
  const status = { granted: 'On', denied: 'Blocked (allow it in your browser’s site settings)', default: 'Not enabled yet', unsupported: 'Not supported in this browser' }[perm]

  return (
    <section aria-label="Alerts" className="space-y-3 rounded-3xl bg-white p-4 shadow-sm dark:bg-slate-900">
      <h2 className="font-extrabold">Alerts</h2>
      <p className="text-sm">Notifications: <strong>{status}</strong>. Sound: <strong>{soundOn ? 'On' : 'Off'}</strong>.</p>
      <div className="flex flex-wrap gap-2">
        <button className={btn} aria-pressed={soundOn} onClick={() => { unlockAudio(); onToggleSound() }}>Turn sound {soundOn ? 'off' : 'on'}</button>
        {perm === 'default' && <button className={btn} onClick={() => { unlockAudio(); requestNotifyPermission().then(() => refresh((n) => n + 1)) }}>Enable notifications</button>}
        <button className="min-h-[44px] rounded-xl bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700" onClick={testAlert}>Test sound and notification</button>
      </div>
      {!window.isSecureContext && (
        <p className="text-sm text-amber-700 dark:text-amber-300">This page isn’t on https or localhost, so browsers block notifications. Sound still works. Put the app online (for example on Netlify or Vercel) to get phone notifications.</p>
      )}
      <p className="text-xs text-slate-500 dark:text-slate-400">Keep the app open for alerts. A locked phone can freeze the page, and the alert then fires when you return.</p>
    </section>
  )
}

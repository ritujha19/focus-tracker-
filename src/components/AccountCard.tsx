import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth'
import { useSync, type SyncStatus } from '../sync'
import { useStore } from '../store'
import { Button, field } from './ui'

const STATUS: Record<SyncStatus, string> = {
  off: 'Not syncing', syncing: 'Syncing…', synced: 'Up to date', paused: 'Waiting for your decision', offline: 'Offline. Changes will sync when you reconnect.', error: 'Could not sync. Will retry.',
}
const btn = 'inline-flex min-h-[44px] items-center rounded-xl border border-line px-4 text-sm font-semibold hover:bg-bg'

export default function AccountCard() {
  const { user, available, logout, updateName, changePassword, deleteAccount } = useAuth()
  const { status, lastSynced, syncNow } = useSync()
  const { replaceAll } = useStore()
  const [name, setName] = useState(user?.name ?? '')
  const [cur, setCur] = useState(''); const [next, setNext] = useState(''); const [delPw, setDelPw] = useState('')
  const [msg, setMsg] = useState(''); const [err, setErr] = useState('')

  const run = async (fn: () => Promise<void>, ok: string) => {
    setMsg(''); setErr('')
    try { await fn(); setMsg(ok) } catch (e) { setErr(e instanceof Error ? e.message : 'Something went wrong.') }
  }
  const wipeLocal = async () => { // for shared computers: also remove this device's copy
    await replaceAll({})
    Object.keys(localStorage).filter((k) => k.startsWith('ft2.sync.') || k === 'ft2.timer.v1').forEach((k) => localStorage.removeItem(k))
  }

  if (!user) {
    return (
      <div className="space-y-3">
        {!available && <p role="status" className="text-sm text-muted">The account server is unavailable right now. You can still open sign-in or create an account, but account actions will work once the server is running.</p>}
        <p className="text-sm">You are using the app as a <strong>guest</strong>. Everything is saved on this device only. Create a free account to sync across devices and keep a backup.</p>
        <div className="flex flex-wrap gap-2"><Link to="/login" className={btn}>Sign in</Link><Link to="/signup" className={btn}>Create account</Link></div>
      </div>
    )
  }
  return (
    <div className="space-y-4">
      <div>
        <p className="font-semibold">{user.email}</p>
        <p className="text-sm text-muted">{STATUS[status]}{status === 'synced' && lastSynced ? ` · ${lastSynced.toLocaleTimeString()}` : ''}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" onClick={syncNow}>Sync now</Button>
        <Button variant="ghost" onClick={() => void logout()}>Sign out</Button>
        <Button variant="ghost" onClick={() => { if (window.confirm('Sign out and remove all data from this device? It stays in your account.')) void logout().then(wipeLocal) }}>Sign out and clear this device</Button>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void run(() => updateName(name), 'Name saved.') }} className="flex gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Your name" aria-label="Your name" className={field} />
        <Button type="submit" variant="ghost">Save</Button>
      </form>
      <details><summary className="min-h-[44px] cursor-pointer py-3 text-sm font-semibold">Change password</summary>
        <form onSubmit={(e) => { e.preventDefault(); void run(async () => { await changePassword(cur, next); setCur(''); setNext('') }, 'Password changed. Other devices were signed out.') }} className="space-y-2">
          <input type="password" required autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} placeholder="Current password" aria-label="Current password" className={field} />
          <input type="password" required minLength={10} maxLength={128} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} placeholder="New password (at least 10 characters)" aria-label="New password" className={field} />
          <Button type="submit" variant="ghost">Change password</Button>
        </form>
      </details>
      <details><summary className="min-h-[44px] cursor-pointer py-3 text-sm font-semibold text-rose-600 dark:text-rose-300">Delete account</summary>
        <form onSubmit={(e) => { e.preventDefault(); if (window.confirm('Delete your account and all its saved data? Data on this device stays. This cannot be undone.')) void run(() => deleteAccount(delPw), 'Account deleted.') }} className="space-y-2">
          <p className="text-sm text-muted">This removes your account and its cloud copy. Enter your password to confirm.</p>
          <input type="password" required autoComplete="current-password" value={delPw} onChange={(e) => setDelPw(e.target.value)} placeholder="Password" aria-label="Password to confirm" className={field} />
          <Button type="submit" variant="ghost">Delete my account</Button>
        </form>
      </details>
      {msg && <p role="status" className="text-sm">{msg}</p>}
      {err && <p role="alert" className="text-sm text-rose-600 dark:text-rose-300">{err}</p>}
    </div>
  )
}

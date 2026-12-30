import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { api, ApiError } from './lib/api'
import { useAuth } from './auth'
import { useStore } from './store'
import { decideSync } from './lib/syncPlan'

type Snapshot = ReturnType<ReturnType<typeof useStore>['exportData']>

export type SyncStatus = 'off' | 'syncing' | 'synced' | 'paused' | 'offline' | 'error'
export type Choice = 'account' | 'device' | 'combine'
interface SyncApi {
  status: SyncStatus
  lastSynced: Date | null
  pending: 'first' | 'conflict' | null // a decision only you can make
  syncNow: () => void
  resolve: (c: Choice) => Promise<void>
  later: () => void
}
const Ctx = createContext<SyncApi | null>(null)

/**
 * Keeps the signed-in account and this device the same. Guests are never synced.
 * The server holds one copy per account with a revision number; a save is only accepted if it is based on the latest revision.
 */
export function SyncProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const store = useStore()
  const uid = user?.id ?? null
  const [status, setStatus] = useState<SyncStatus>('off')
  const [last, setLast] = useState<Date | null>(null)
  const [pending, setPending] = useState<'first' | 'conflict' | null>(null)

  const storeRef = useRef(store); storeRef.current = store
  const uidRef = useRef(uid); uidRef.current = uid
  const pendingRef = useRef(pending); pendingRef.current = pending
  const rev = useRef(0)
  const baseline = useRef('')   // the data exactly as last synced, to tell real changes from noise
  const timer = useRef<number>()
  const busy = useRef(false)

  const K = (k: string) => `ft2.sync.${k}.${uidRef.current}`
  const setRev = (n: number) => { rev.current = n; localStorage.setItem(K('rev'), String(n)) }
  const storedDirty = () => localStorage.getItem(K('dirty')) === '1'
  const setStoredDirty = (b: boolean) => (b ? localStorage.setItem(K('dirty'), '1') : localStorage.removeItem(K('dirty')))
  const json = () => JSON.stringify(storeRef.current.exportData())
  const hasData = () => { const s = storeRef.current; return s.tasks.length + s.projects.length + s.rules.length + s.commitments.length + s.sessions.length > 0 }
  const isDirty = () => storedDirty() || (baseline.current !== '' && json() !== baseline.current)
  const done = (snapshotJson: string, newRev: number) => { setRev(newRev); baseline.current = snapshotJson; setStoredDirty(false); setStatus('synced'); setLast(new Date()) }
  const fail = (e: unknown) => setStatus(e instanceof ApiError && e.status === 401 ? 'off' : e instanceof ApiError && e.status === 0 ? 'offline' : 'error')

  const push = async (force = false, data?: Snapshot) => {
    if (!uidRef.current || busy.current) return
    busy.current = true; setStatus('syncing')
    const body = data ? JSON.stringify(data) : json()
    try {
      const r = await api<{ rev: number }>('PUT', '/api/sync', { baseRev: rev.current, data: JSON.parse(body), force })
      done(body, r.rev)
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) { setPending('conflict'); setStatus('paused') } else fail(e)
    } finally { busy.current = false }
  }

  const pull = async () => {
    if (!uidRef.current || busy.current || pendingRef.current) return
    busy.current = true; setStatus('syncing')
    let r: { rev: number; data?: Snapshot | null; unchanged?: boolean }
    try { r = await api('GET', `/api/sync?since=${rev.current}`) } catch (e) { busy.current = false; return fail(e) }
    busy.current = false
    const action = decideSync({ unchanged: !!r.unchanged, remoteEmpty: !r.unchanged && !r.data, localHasData: hasData(), localRev: rev.current, dirty: isDirty() })
    if (action === 'adopt') { const n = await storeRef.current.replaceAll(r.data!); done(JSON.stringify(n), r.rev) }
    else if (action === 'push') await push()
    else if (action === 'choose') { setPending('first'); setStatus('paused') }
    else if (action === 'conflict') { setPending('conflict'); setStatus('paused') }
    else { if (!baseline.current) baseline.current = json(); setStatus('synced'); setLast(new Date()) }
  }

  const flush = () => {
    if (!uidRef.current || pendingRef.current) return
    if (busy.current) return schedule()
    if (baseline.current !== '' && json() === baseline.current) return
    setStoredDirty(true)
    void push()
  }
  const schedule = () => { window.clearTimeout(timer.current); timer.current = window.setTimeout(flush, 2000) }

  // Start (or stop) when you sign in or out.
  useEffect(() => {
    window.clearTimeout(timer.current)
    if (!uid) { setStatus('off'); setPending(null); return }
    rev.current = Number(localStorage.getItem(K('rev')) ?? 0)
    baseline.current = ''
    void pull()
  }, [uid]) // eslint-disable-line react-hooks/exhaustive-deps

  // Save a moment after you change something.
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (uidRef.current) schedule()
  }, [store.tasks, store.categories, store.events, store.sessions, store.rules, store.commitments, store.projects, store.rawSettings]) // eslint-disable-line react-hooks/exhaustive-deps

  // Check for changes from other devices when you come back to the app or reconnect.
  useEffect(() => {
    const check = () => { if (document.visibilityState === 'visible') void pull() }
    document.addEventListener('visibilitychange', check)
    window.addEventListener('online', check)
    return () => { document.removeEventListener('visibilitychange', check); window.removeEventListener('online', check) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const resolve = async (choice: Choice) => {
    setPending(null); setStatus('syncing')
    try {
      const r = await api<{ rev: number; data: Snapshot | null }>('GET', '/api/sync')
      if (choice === 'account' && r.data) { const n = await storeRef.current.replaceAll(r.data); done(JSON.stringify(n), r.rev) }
      else if (choice === 'combine') { const n = await storeRef.current.mergeIn(r.data ?? {}); setRev(r.rev); await push(false, n) }
      else { setRev(r.rev); await push(true) } // keep this device's data, replacing the account's
    } catch (e) { fail(e) }
  }

  const value: SyncApi = { status, lastSynced: last, pending, syncNow: () => void pull(), resolve, later: () => { setPending(null); setStatus('paused') } }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSync() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useSync must be used inside <SyncProvider>')
  return s
}

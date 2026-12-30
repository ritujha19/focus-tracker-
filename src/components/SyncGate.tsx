import { useEffect, useRef } from 'react'
import { useSync, type Choice } from '../sync'
import { Button } from './ui'

/** Asks the one question only you can answer: which copy of your data should win. */
export default function SyncGate() {
  const { pending, resolve, later } = useSync()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (pending && !d.open) d.showModal()
    if (!pending && d.open) d.close()
  }, [pending])

  const pick = (c: Choice) => (
    <Button key={c} variant={c === 'combine' || (pending === 'conflict' && c === 'account') ? 'primary' : 'ghost'} onClick={() => void resolve(c)} className="w-full justify-start text-left">
      {{
        combine: 'Combine both (recommended)',
        account: pending === 'conflict' ? 'Use the account’s data (discard changes on this device)' : 'Use my account’s data',
        device: pending === 'conflict' ? 'Keep this device’s data (replace the account’s)' : 'Use this device’s data',
      }[c]}
    </Button>
  )
  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); later() }} aria-labelledby="sg-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-line bg-surface p-0 text-ink backdrop:bg-black/40">
      {pending && (
        <div className="space-y-3 p-5">
          <h2 id="sg-title" className="text-lg font-extrabold">{pending === 'first' ? 'You have data in two places' : 'Your account changed on another device'}</h2>
          <p className="text-sm text-muted">
            {pending === 'first' ? 'This device has tasks, and your account already has saved data. Choose what to keep. Nothing is deleted until you choose.'
              : 'Changes were saved from another device while you also made changes here. Choose which version to keep.'}
          </p>
          <div className="space-y-2">{(pending === 'first' ? (['combine', 'account', 'device'] as Choice[]) : (['account', 'device'] as Choice[])).map(pick)}</div>
          {pending === 'first' && <p className="text-xs text-muted">Combining keeps everything from both. If you deleted something on one device, it may come back.</p>}
          <button onClick={later} className="min-h-[44px] text-sm font-semibold text-accent underline">Decide later</button>
        </div>
      )}
    </dialog>
  )
}

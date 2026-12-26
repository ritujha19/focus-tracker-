/** Ticks from a Web Worker: browsers throttle page timers in background tabs but not workers. */
export function startTicker(cb: () => void, ms: number) {
  try {
    const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`], { type: 'text/javascript' }))
    const w = new Worker(url)
    w.onmessage = cb
    return () => { w.terminate(); URL.revokeObjectURL(url) }
  } catch {
    const id = setInterval(cb, ms)
    return () => clearInterval(id)
  }
}

// Sound, vibration and notification for "time's up".
let ctx: AudioContext | null = null
let loop: number | undefined
let cutoff: number | undefined

/** Browsers only allow audio after a user gesture. Called from clicks and the first tap on the page. */
export function unlockAudio() {
  try {
    const Ctor = window.AudioContext || (window as any).webkitAudioContext
    if (!ctx) ctx = new Ctor()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch { /* audio unsupported: silently skip */ }
}

export async function requestNotifyPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    try { await Notification.requestPermission() } catch { /* ignore */ }
  }
}

export const notificationState = (): NotificationPermission | 'unsupported' =>
  'Notification' in window ? Notification.permission : 'unsupported'

function beep() {
  if (!ctx) unlockAudio()
  const c = ctx
  if (!c) return
  const t0 = c.currentTime
  ;[0, 0.3, 0.6].forEach((offset) => {
    const osc = c.createOscillator()
    const gain = c.createGain()
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0.0001, t0 + offset)
    gain.gain.exponentialRampToValueAtTime(0.4, t0 + offset + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + 0.2)
    osc.connect(gain).connect(c.destination)
    osc.start(t0 + offset)
    osc.stop(t0 + offset + 0.22)
  })
  try { navigator.vibrate?.([300, 150, 300, 150, 300]) } catch { /* not supported */ }
}

/** Rings every 1.8 s until stopAlarm() or 30 s, so you can't miss it. */
export function startAlarm(onEnd: () => void) {
  stopAlarm()
  beep()
  loop = window.setInterval(beep, 1800)
  cutoff = window.setTimeout(() => { stopAlarm(); onEnd() }, 30_000)
}

export function stopAlarm() {
  clearInterval(loop); clearTimeout(cutoff)
  loop = undefined; cutoff = undefined
}

export async function showNotification(title: string, body: string, tag = 'focus') {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const opts: any = { body, tag, renotify: true, requireInteraction: tag === 'timer-done', vibrate: [300, 150, 300] }
  try {
    // Phones only allow notifications through a service worker; desktops allow both.
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) return void (await reg.showNotification(title, opts))
  } catch { /* fall through */ }
  try { new Notification(title, opts) } catch { /* ignore */ }
}

export const notifyDone = (taskTitle: string) => showNotification("Time's up", `${taskTitle}: did you finish?`, 'timer-done')

export function testAlert() {
  unlockAudio(); beep()
  void notifyDone('Test alert')
}

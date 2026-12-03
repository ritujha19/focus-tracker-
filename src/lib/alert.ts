// Sound + browser notification when a timer ends.
let ctx: AudioContext | null = null

/** Browsers only allow audio after a user gesture, so call this from a click handler. */
export function unlockAudio() {
  try {
    const Ctor = window.AudioContext || (window as any).webkitAudioContext
    if (!ctx) ctx = new Ctor()
    void ctx.resume()
  } catch { /* audio unsupported: silently skip */ }
}

export function requestNotifyPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    void Notification.requestPermission()
  }
}

function beep() {
  const c = ctx
  if (!c) return
  const t0 = c.currentTime
  ;[0, 0.3, 0.6].forEach((offset) => {
    const osc = c.createOscillator()
    const gain = c.createGain()
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0.0001, t0 + offset)
    gain.gain.exponentialRampToValueAtTime(0.3, t0 + offset + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + 0.2)
    osc.connect(gain).connect(c.destination)
    osc.start(t0 + offset)
    osc.stop(t0 + offset + 0.22)
  })
}

export function notifyDone(taskTitle: string, sound: boolean) {
  if (sound) beep()
  if ('Notification' in window && Notification.permission === 'granted') {
    try { new Notification("Time's up", { body: `${taskTitle}: did you finish?` }) } catch { /* ignore */ }
  }
}

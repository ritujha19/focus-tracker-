// Sends email through Resend's REST API (no library). Without a key, the link is printed to the server console (development only).
let sink = null
export const setMailSink = (fn) => { sink = fn } // tests read the reset link through this

export async function sendMail({ to, subject, text }) {
  if (sink) return sink({ to, subject, text })
  const key = process.env.RESEND_API_KEY
  if (!key) {
    if (process.env.NODE_ENV === 'production') console.error('Email is not configured (RESEND_API_KEY missing); a password reset email was NOT sent.')
    else console.log(`\n[email to ${to}]\n${subject}\n${text}\n`)
    return
  }
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM || 'Focus Tracker <onboarding@resend.dev>', to, subject, text }),
  })
  if (!r.ok) console.error('Email provider returned', r.status)
}

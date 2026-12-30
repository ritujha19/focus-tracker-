import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Target } from 'lucide-react'
import { useAuth } from '../auth'
import { Button, field } from '../components/ui'

function Layout({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  const { available } = useAuth()
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <Link to="/" className="mb-6 flex items-center gap-2 text-lg font-extrabold"><Target className="text-accent" size={22} aria-hidden /> Focus Tracker</Link>
      <div className="rounded-2xl border border-line bg-surface p-6">
        <h1 className="mb-4 text-2xl font-extrabold">{title}</h1>
        {!available && <p role="alert" className="mb-4 rounded-xl bg-bg p-3 text-sm">Accounts are not available right now (the account server is not running). You can keep using the app as a guest.</p>}
        {children}
      </div>
      {footer && <div className="mt-4 text-center text-sm">{footer}</div>}
      <Link to="/" className="mt-4 min-h-[44px] text-center text-sm font-semibold text-accent underline">Continue as guest</Link>
    </div>
  )
}

function useSubmit() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const run = async (fn: () => Promise<void>) => {
    setError(''); setBusy(true)
    try { await fn() } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong.') } finally { setBusy(false) }
  }
  return { error, busy, run }
}
const Err = ({ text }: { text: string }) => (text ? <p role="alert" className="text-sm text-rose-600 dark:text-rose-300">{text}</p> : null)
const link = 'font-semibold text-accent underline'

export function Login() {
  const { login } = useAuth(); const nav = useNavigate(); const s = useSubmit()
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('')
  return (
    <Layout title="Sign in" footer={<>New here? <Link className={link} to="/signup">Create an account</Link></>}>
      <form onSubmit={(e) => { e.preventDefault(); void s.run(async () => { await login(email, password); nav('/') }) }} className="space-y-3">
        <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" aria-label="Email" className={field} />
        <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" aria-label="Password" className={field} />
        <Err text={s.error} />
        <Button type="submit" disabled={s.busy} className="w-full">{s.busy ? 'Signing in…' : 'Sign in'}</Button>
        <p className="text-center text-sm"><Link className={link} to="/forgot">Forgot your password?</Link></p>
      </form>
    </Layout>
  )
}

export function Signup() {
  const { signup } = useAuth(); const nav = useNavigate(); const s = useSubmit()
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [password, setPassword] = useState('')
  return (
    <Layout title="Create your account" footer={<>Already have one? <Link className={link} to="/login">Sign in</Link></>}>
      <form onSubmit={(e) => { e.preventDefault(); void s.run(async () => { await signup(email, password, name); nav('/') }) }} className="space-y-3">
        <input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name (optional)" aria-label="Name" className={field} />
        <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" aria-label="Email" className={field} />
        <input type="password" required minLength={10} maxLength={128} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (at least 10 characters)" aria-label="Password" className={field} />
        <p className="text-xs text-muted">Your tasks on this device are kept and can be saved to your account after you sign up.</p>
        <Err text={s.error} />
        <Button type="submit" disabled={s.busy} className="w-full">{s.busy ? 'Creating…' : 'Create account'}</Button>
      </form>
    </Layout>
  )
}

export function Forgot() {
  const { forgot } = useAuth(); const s = useSubmit()
  const [email, setEmail] = useState(''); const [message, setMessage] = useState('')
  return (
    <Layout title="Reset your password" footer={<Link className={link} to="/login">Back to sign in</Link>}>
      {message ? <p role="status" className="text-sm">{message}</p> : (
        <form onSubmit={(e) => { e.preventDefault(); void s.run(async () => setMessage(await forgot(email))) }} className="space-y-3">
          <p className="text-sm text-muted">Enter your email and we will send a link to choose a new password.</p>
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" aria-label="Email" className={field} />
          <Err text={s.error} />
          <Button type="submit" disabled={s.busy} className="w-full">{s.busy ? 'Sending…' : 'Send reset link'}</Button>
        </form>
      )}
    </Layout>
  )
}

export function Reset() {
  const { reset } = useAuth(); const [params] = useSearchParams(); const s = useSubmit()
  const token = params.get('token') ?? ''
  const [password, setPassword] = useState(''); const [ok, setOk] = useState(false)
  return (
    <Layout title="Choose a new password" footer={<Link className={link} to="/login">Back to sign in</Link>}>
      {ok ? <p role="status" className="text-sm">Your password was changed. You were signed out everywhere, so <Link className={link} to="/login">sign in</Link> with the new one.</p> : !token ? (
        <p className="text-sm">This link is missing its code. Ask for a new one on the <Link className={link} to="/forgot">reset page</Link>.</p>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); void s.run(async () => { await reset(token, password); setOk(true) }) }} className="space-y-3">
          <input type="password" required minLength={10} maxLength={128} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="New password (at least 10 characters)" aria-label="New password" className={field} />
          <Err text={s.error} />
          <Button type="submit" disabled={s.busy} className="w-full">{s.busy ? 'Saving…' : 'Save new password'}</Button>
        </form>
      )}
    </Layout>
  )
}

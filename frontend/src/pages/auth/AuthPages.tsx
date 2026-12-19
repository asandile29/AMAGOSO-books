import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { MailCheck } from 'lucide-react'
import { useAuth } from '@/store/auth'
import { dashboardPath } from '@/lib/roles'
import { supabaseConfigured } from '@/lib/supabase'
import { Button, Field, FormError, Input } from '@/components/ui'

function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white">
      <div className="hidden lg:flex flex-col justify-between bg-brown-dark p-12 text-white">
        <Link to="/" className="inline-flex w-fit rounded-md bg-[#f4efe6] px-2 py-1"><img src="/AMBLogo.png" alt="Amagoso Books" className="h-8 w-auto" /></Link>
        <div>
          <p className="font-display text-4xl leading-tight">Stories rooted in us.</p>
          <p className="mt-4 text-charcoal-100 max-w-md">African literature in South Africa's languages — for readers and the libraries that serve them.</p>
        </div>
        <p className="text-xs text-charcoal-200">© {new Date().getFullYear()} Amagoso Holdings</p>
      </div>
      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <Link to="/" className="lg:hidden inline-flex rounded-md bg-[#f4efe6] px-2 py-1 mb-8"><img src="/AMBLogo.png" alt="Amagoso Books" className="h-7 w-auto" /></Link>
          <h1 className="font-display text-3xl text-brown-dark">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-charcoal-500">{subtitle}</p>}
          {!supabaseConfigured && <div className="mt-4"><FormError message="Sign-in is not configured for this environment." /></div>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-sm text-charcoal-500 text-center">{footer}</div>}
        </div>
      </div>
    </div>
  )
}

/** Only allow same-site relative redirects after sign-in (prevents open redirects). */
export function safeNext(next: string | null): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return null
  return next
}

export function LoginPage() {
  const { signIn, status, me, profileError } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(profileError)
  const next = safeNext(params.get('next'))

  if (status === 'signedIn' && me) return <Navigate to={next ?? dashboardPath(me)} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await signIn(email, password)
      navigate(next ?? dashboardPath(useAuth.getState().me), { replace: true })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to continue reading." footer={<>New to Amagoso? <Link to="/register" className="text-brown-rich font-semibold">Create an account</Link></>}>
      {params.get('confirmed') && <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">Email confirmed. You can sign in now.</div>}
      {params.get('reset') && <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">Password updated. Sign in with your new password.</div>}
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Email">{(id) => <Input id={id} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        <Field label="Password">{(id) => <Input id={id} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
        <div className="text-right -mt-2"><Link to="/forgot-password" className="text-xs text-brown-rich">Forgot your password?</Link></div>
        <FormError message={error} />
        <Button type="submit" className="w-full" loading={busy} disabled={!email || !password || !supabaseConfigured}>Sign in</Button>
      </form>
    </AuthShell>
  )
}

export function passwordProblem(password: string): string | null {
  if (password.length < 8) return 'Use at least 8 characters.'
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return 'Use a mix of letters and numbers.'
  return null
}

export function RegisterPage() {
  const { signUp, status, me } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', password: '', confirm: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)

  if (status === 'signedIn' && me && !sentTo) return <Navigate to={dashboardPath(me)} replace />

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const problem = passwordProblem(form.password)
    if (!form.firstName.trim()) return setError('Please enter your first name.')
    if (problem) return setError(problem)
    if (form.password !== form.confirm) return setError('The passwords do not match.')
    setBusy(true)
    setError(null)
    try {
      const { needsConfirmation } = await signUp({ email: form.email, password: form.password, firstName: form.firstName, lastName: form.lastName })
      if (needsConfirmation) setSentTo(form.email)
      else navigate(dashboardPath(useAuth.getState().me), { replace: true })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (sentTo) {
    return (
      <AuthShell title="Check your email">
        <div className="rounded-2xl border border-brown-border/60 bg-brown-warm p-6 text-center">
          <MailCheck className="mx-auto text-gold-600 mb-3" size={32} />
          <p className="text-sm text-charcoal-600">We sent a confirmation link to <strong>{sentTo}</strong>. Open it to activate your account, then sign in.</p>
        </div>
        <Link to="/login" className="btn-secondary w-full text-center text-sm block mt-6">Go to sign in</Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Create your account" subtitle="Buy books and keep your reading in one place. Library members: use the email your library invited." footer={<>Already have an account? <Link to="/login" className="text-brown-rich font-semibold">Sign in</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name">{(id) => <Input id={id} autoComplete="given-name" required value={form.firstName} onChange={set('firstName')} />}</Field>
          <Field label="Last name">{(id) => <Input id={id} autoComplete="family-name" value={form.lastName} onChange={set('lastName')} />}</Field>
        </div>
        <Field label="Email">{(id) => <Input id={id} type="email" autoComplete="email" required value={form.email} onChange={set('email')} />}</Field>
        <Field label="Password" hint="At least 8 characters, letters and numbers.">{(id) => <Input id={id} type="password" autoComplete="new-password" required value={form.password} onChange={set('password')} />}</Field>
        <Field label="Confirm password">{(id) => <Input id={id} type="password" autoComplete="new-password" required value={form.confirm} onChange={set('confirm')} />}</Field>
        <FormError message={error} />
        <Button type="submit" className="w-full" loading={busy} disabled={!supabaseConfigured}>Create account</Button>
      </form>
    </AuthShell>
  )
}

export function ForgotPasswordPage() {
  const { requestPasswordReset } = useAuth()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await requestPasswordReset(email)
      setSent(true)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell title="Reset your password" subtitle="We'll email you a link to choose a new password." footer={<Link to="/login" className="text-brown-rich">Back to sign in</Link>}>
      {sent ? (
        <div className="rounded-2xl border border-brown-border/60 bg-brown-warm p-6 text-center text-sm text-charcoal-600">
          If an account exists for <strong>{email}</strong>, a reset link is on its way.
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Email">{(id) => <Input id={id} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
          <FormError message={error} />
          <Button type="submit" className="w-full" loading={busy} disabled={!email}>Send reset link</Button>
        </form>
      )}
    </AuthShell>
  )
}

/** Landing page for password-recovery and invitation links (Supabase signs the user in first). */
export function ResetPasswordPage() {
  const { session, status, updatePassword, signOut } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [waited, setWaited] = useState(false)
  useEffect(() => { const t = setTimeout(() => setWaited(true), 2500); return () => clearTimeout(t) }, [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const problem = passwordProblem(password)
    if (problem) return setError(problem)
    if (password !== confirm) return setError('The passwords do not match.')
    setBusy(true)
    setError(null)
    try {
      await updatePassword(password)
      await signOut()
      navigate('/login?reset=1', { replace: true })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (!session && (status !== 'initialising' && waited)) {
    return (
      <AuthShell title="Link expired" subtitle="This password link is invalid or has expired.">
        <Link to="/forgot-password" className="btn-primary w-full text-center text-sm block">Request a new link</Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Choose a password" subtitle="Set the password you'll use to sign in.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="New password" hint="At least 8 characters, letters and numbers.">{(id) => <Input id={id} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
        <Field label="Confirm password">{(id) => <Input id={id} type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />}</Field>
        <FormError message={error} />
        <Button type="submit" className="w-full" loading={busy} disabled={!session}>Save password</Button>
      </form>
    </AuthShell>
  )
}

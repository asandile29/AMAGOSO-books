import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { MailCheck, ShieldCheck, Smartphone } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { catalogueApi } from '@/lib/api'
import { useAsync } from '@/lib/useAsync'
import { useAuth } from '@/store/auth'
import { dashboardPath } from '@/lib/roles'
import { supabase, supabaseConfigured } from '@/lib/supabase'
import { Button, Field, FormError, Input } from '@/components/ui'

// "Welcome" in South Africa's languages, cycled on the sign-in panel.
const GREETINGS = [
  ['Sawubona', 'isiZulu'], ['Molo', 'isiXhosa'], ['Dumela', 'Sesotho'], ['Thobela', 'Sepedi'], ['Avuxeni', 'Xitsonga'],
  ['Ndaa', 'Tshivenda'], ['Lotjhani', 'isiNdebele'], ['Goeie dag', 'Afrikaans'], ['Dumela', 'Setswana'], ['Sawubona', 'siSwati'], ['Hello', 'English'],
] as const

function Greeting() {
  const reduce = useReducedMotion()
  const [i, setI] = useState(0)
  useEffect(() => {
    if (reduce) return
    const t = window.setInterval(() => setI((n) => (n + 1) % GREETINGS.length), 2600)
    return () => window.clearInterval(t)
  }, [reduce])
  const [word, lang] = GREETINGS[i]
  return (
    <div className="h-[4.5rem] overflow-hidden" aria-live="off">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={i} initial={{ y: 28, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -28, opacity: 0 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
          <p className="font-display text-5xl text-gold-300">{word}</p>
          <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/50">{lang}</p>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

/** Decorative fallback when the catalogue can't be reached: bundled demo-cover artwork. */
const FALLBACK_COVERS = ['/demo-covers/b001.jpg', '/demo-covers/b004.jpg', '/demo-covers/b007.jpg']

/** Three catalogue covers drifting gently. Sized from the panel's height so they fit short screens too. */
function FloatingCovers() {
  const reduce = useReducedMotion()
  const books = useAsync(() => catalogueApi.books({ featured: true, pageSize: 3 }).catch(() => null), [])
  if (books.loading) return null
  const live = (books.data?.items ?? []).filter((b) => b.coverUrl).slice(0, 3).map((b) => ({ id: b.id, src: b.coverUrl! }))
  const items = live.length === 3 ? live : FALLBACK_COVERS.map((src) => ({ id: src, src }))
  const spots = [
    { left: '0%', top: '16%', r: -8, d: 0 },
    { left: '30%', top: '2%', r: 3, d: 0.6 },
    { left: '60%', top: '18%', r: 9, d: 1.2 },
  ]
  return (
    <div className="relative h-full w-full max-w-[440px]" aria-hidden>
      {items.map((b, i) => (
        <motion.img key={b.id} src={b.src} alt="" className="absolute h-[78%] w-auto aspect-[2/3] object-cover rounded-md shadow-[0_24px_50px_-12px_rgba(0,0,0,0.8)] ring-1 ring-white/10"
          style={{ left: spots[i].left, top: spots[i].top, rotate: spots[i].r }}
          initial={reduce ? false : { opacity: 0, y: 40 }}
          animate={reduce ? { opacity: 1 } : { opacity: 1, y: [0, -12, 0] }}
          transition={reduce ? undefined : { opacity: { duration: 0.8, delay: 0.3 + i * 0.15 }, y: { duration: 6, repeat: Infinity, ease: 'easeInOut', delay: spots[i].d } }} />
      ))}
    </div>
  )
}

const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.1 } } }
const rise = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } }

function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="h-screen h-dvh overflow-hidden grid lg:grid-cols-[1.05fr_1fr] bg-white">
      {/* brand panel */}
      <div className="relative hidden lg:flex h-full min-h-0 flex-col justify-between overflow-hidden bg-brown-dark px-12 py-10 text-white">
        <motion.img src="/images/login.jpg" alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover"
          initial={{ scale: 1.08, opacity: 0 }} animate={{ scale: 1, opacity: 0.45 }} transition={{ duration: 1.6, ease: 'easeOut' }} />
        <div className="absolute inset-0 bg-gradient-to-br from-brown-dark/95 via-brown-dark/80 to-black/90" aria-hidden />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_70%,rgba(184,116,61,0.22),transparent_55%)]" aria-hidden />
        <Link to="/" className="relative w-fit" aria-label="Amagoso Books home"><img src="/AMBLogo-white.png" alt="Amagoso Books" className="h-12 w-auto" /></Link>
        <div className="relative flex min-h-0 flex-1 flex-col justify-center gap-6 py-6 [@media(min-height:820px)]:gap-10">
          <div className="min-h-0 flex-1 max-h-[300px] [@media(max-height:540px)]:hidden"><FloatingCovers /></div>
          <div className="shrink-0">
            <div className="[@media(max-height:600px)]:hidden"><Greeting /></div>
            <p className="mt-5 font-display text-3xl xl:text-4xl leading-tight text-white">Rooted in knowledge.<br /><span className="text-gold-300">Growing</span> Africa's stories.</p>
            <p className="mt-4 max-w-md font-serif text-lg text-white/70">African literature in South Africa's languages — for readers and the libraries that serve them.</p>
          </div>
        </div>
        <p className="relative text-xs text-white/40">© {new Date().getFullYear()} Amagoso Holdings</p>
      </div>

      {/* form panel */}
      <div className="relative h-full min-h-0 overflow-y-auto">
        <div className="absolute inset-0 grain opacity-50 pointer-events-none" aria-hidden />
        <div className="lg:hidden sticky top-0 z-10 bg-brown-dark px-6 py-4">
          <Link to="/"><img src="/AMBLogo-white.png" alt="Amagoso Books" className="h-8 w-auto" /></Link>
        </div>
        <div className="flex min-h-full items-center justify-center px-6 py-8">
        <motion.div className="relative w-full max-w-sm" variants={stagger} initial="hidden" animate="show">
          <motion.p variants={rise} className="eyebrow inline-flex items-center gap-2"><span className="h-px w-6 bg-current opacity-60" />Amagoso Books</motion.p>
          <motion.h1 variants={rise} className="mt-2 font-display text-3xl xl:text-4xl text-charcoal">{title}</motion.h1>
          {subtitle && <motion.p variants={rise} className="mt-2 text-sm text-charcoal-500">{subtitle}</motion.p>}
          {!supabaseConfigured && <motion.div variants={rise} className="mt-4"><FormError message="Sign-in is not configured for this environment." /></motion.div>}
          <motion.div variants={rise} className="mt-6 rounded-2xl border border-sand bg-white p-6 shadow-lift">{children}</motion.div>
          {footer && <motion.div variants={rise} className="mt-5 text-sm text-charcoal-500 text-center">{footer}</motion.div>}
        </motion.div>
        </div>
      </div>
    </div>
  )
}

/** Only allow same-site relative redirects after sign-in (prevents open redirects). */
export function safeNext(next: string | null): string | null {
  // Same-origin paths only: reject protocol-relative, backslash and control-character tricks.
  if (!next || !next.startsWith('/') || next.startsWith('//') || /[\\\u0000-\u001f]/.test(next)) return null
  return next
}

export function LoginPage() {
  const { signIn, status, me, profileError, mfaPending } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(profileError)
  const next = safeNext(params.get('next'))

  if (status === 'signedIn' && me && mfaPending) return <Navigate to={`/verify${next ? `?next=${encodeURIComponent(next)}` : ''}`} replace />
  if (status === 'signedIn' && me) return <Navigate to={next ?? dashboardPath(me)} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await signIn(email, password)
      const st = useAuth.getState()
      if (st.mfaPending) navigate(`/verify${next ? `?next=${encodeURIComponent(next)}` : ''}`, { replace: true })
      else navigate(next ?? dashboardPath(st.me), { replace: true })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to continue reading." footer={<>New to Amagoso? <Link to="/register" className="font-semibold text-gold-700 hover:text-gold-800">Create an account</Link></>}>
      {params.get('confirmed') && <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">Email confirmed. You can sign in now.</div>}
      {params.get('reset') && <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">Password updated. Sign in with your new password.</div>}
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Email">{(id) => <Input id={id} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        <Field label="Password">{(id) => <Input id={id} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
        <div className="text-right -mt-2"><Link to="/forgot-password" className="text-xs font-medium text-gold-700 hover:text-gold-800">Forgot your password?</Link></div>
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
          <MailCheck className="mx-auto text-gold-700 mb-3" size={32} />
          <p className="text-sm text-charcoal-600">We sent a confirmation link to <strong>{sentTo}</strong>. Open it to activate your account, then sign in.</p>
        </div>
        <Link to="/login" className="btn-secondary w-full text-center text-sm block mt-6">Go to sign in</Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Create your account" subtitle="Buy books and keep your reading in one place. Library members: use the email your library invited." footer={<>Already have an account? <Link to="/login" className="font-semibold text-gold-700 hover:text-gold-800">Sign in</Link></>}>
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

/**
 * Second step for every role except readers: set up an authenticator app (first time, by QR code)
 * or enter its 6-digit code. Supabase upgrades the session to aal2, which the API requires.
 */
export function VerifyMfaPage() {
  const { status, me, mfaPending, signOut, refreshMe } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const next = safeNext(params.get('next'))
  const [mode, setMode] = useState<'loading' | 'enrol' | 'challenge'>('loading')
  const [factorId, setFactorId] = useState<string | null>(null)
  const [qr, setQr] = useState<string | null>(null)
  const [secret, setSecret] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (status !== 'signedIn' || !mfaPending) return
    let cancelled = false
    ;(async () => {
      setError(null)
      const { data, error: listError } = await supabase.auth.mfa.listFactors()
      if (cancelled) return
      if (listError) { setError('Could not load your sign-in methods. Please try again.'); return }
      const verified = data.totp.find((f) => f.status === 'verified')
      if (verified) { setFactorId(verified.id); setMode('challenge'); return }
      // Clear abandoned set-ups (never verified) before starting a fresh one.
      for (const f of data.all.filter((f) => f.factor_type === 'totp' && f.status !== 'verified'))
        await supabase.auth.mfa.unenroll({ factorId: f.id })
      const { data: enrolled, error: enrolError } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `Authenticator ${new Date().toISOString().slice(0, 10)}` })
      if (cancelled) return
      if (enrolError || !enrolled) { setError(enrolError?.message || 'Could not start authenticator set-up.'); return }
      setFactorId(enrolled.id); setQr(enrolled.totp.qr_code); setSecret(enrolled.totp.secret); setMode('enrol')
    })()
    return () => { cancelled = true }
  }, [status, mfaPending])

  if (status === 'initialising') return null
  if (status === 'signedOut') return <Navigate to="/login" replace />
  if (me && !mfaPending) return <Navigate to={next ?? dashboardPath(me)} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!factorId) return
    setBusy(true); setError(null)
    try {
      const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.trim() })
      if (verifyError) throw verifyError
      const updated = await refreshMe()
      navigate(next ?? dashboardPath(updated), { replace: true })
    } catch (err) {
      const msg = ((err as Error)?.message || '').toLowerCase()
      setError(msg.includes('invalid') || msg.includes('expired') ? 'That code is not valid. Check the time on your phone and try the newest code.' : (err as Error).message || 'Verification failed.')
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  const enrol = mode === 'enrol'
  return (
    <AuthShell
      title={enrol ? 'Secure your account' : 'Two-step verification'}
      subtitle={enrol ? 'Your role needs an authenticator app. Set it up once — it takes a minute.' : 'Enter the 6-digit code from your authenticator app.'}
      footer={<button type="button" onClick={() => signOut()} className="font-semibold text-gold-700 hover:text-gold-800">Sign out</button>}>
      {mode === 'loading' && !error && <p className="text-sm text-charcoal-500">Preparing…</p>}
      {enrol && (
        <ol className="mb-5 space-y-4 text-sm text-charcoal-600">
          <li className="flex gap-3"><Smartphone size={18} className="mt-0.5 shrink-0 text-gold-700" /><span>Open Google Authenticator, Microsoft Authenticator, Authy or a similar app and add an account.</span></li>
          <li className="flex gap-3"><ShieldCheck size={18} className="mt-0.5 shrink-0 text-gold-700" /><span>Scan this code, then type the 6-digit code the app shows.</span></li>
          {qr && <li className="flex justify-center"><img src={qr} alt="QR code for your authenticator app" className="h-44 w-44 rounded-lg border border-sand bg-white p-2" /></li>}
          {secret && <li className="text-center text-xs text-charcoal-500">Can't scan? Enter this key: <code className="select-all break-all font-mono text-charcoal-800">{secret}</code></li>}
        </ol>
      )}
      {mode !== 'loading' && (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="Authentication code">{(id) => (
            <Input id={id} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={6} autoFocus
              className="text-center font-mono text-xl tracking-[0.5em]" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
          )}</Field>
          <FormError message={error} />
          <Button type="submit" className="w-full" loading={busy} disabled={code.length !== 6}>{enrol ? 'Turn on and continue' : 'Verify'}</Button>
        </form>
      )}
      {mode === 'loading' && error && <FormError message={error} />}
    </AuthShell>
  )
}

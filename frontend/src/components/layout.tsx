import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  BarChart3, Bell, BookMarked, BookOpen, Building2, ClipboardCheck, ClipboardList, CreditCard, FileClock, FileText, Gauge, History, Home,
  Inbox, Languages, Layers, LayoutDashboard, LifeBuoy, LogOut, Mail, Menu, Receipt, RotateCcw, Settings, Shield, ShoppingBag,
  SlidersHorizontal, Sparkles, Tags, UserCog, Users, Wallet, X,
} from 'lucide-react'
import { useAuth } from '@/store/auth'
import { can, canAny, dashboardPath, isEmployee, isLibraryAdmin, isOperations, isStaff, isSuperAdmin, ROLE_LABELS } from '@/lib/roles'
import { supabaseConfigured } from '@/lib/supabase'
import { catalogueApi } from '@/lib/api'
import { useAsync } from '@/lib/useAsync'
import type { Me } from '@/lib/types'
import { Spinner } from './ui'
import { Diamond, Logo, PageFade } from './brand'

// ---------------------------------------------------------------- public chrome
const PUBLIC_LINKS = [
  { label: 'Browse Books', to: '/browse' },
  { label: 'Languages', to: '/languages' },
  { label: 'Genres', to: '/genres' },
  { label: 'Libraries', to: '/libraries' },
  { label: 'Pricing', to: '/pricing' },
  { label: 'About', to: '/about' },
  { label: 'Contact', to: '/contact' },
]

function Navbar() {
  const { me, status, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  useEffect(() => setOpen(false), [location.pathname])
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const signedIn = status === 'signedIn'
  const logout = async () => { await signOut(); navigate('/') }

  return (
    <header className={`sticky top-0 z-50 transition-all duration-300 border-b ${scrolled ? 'bg-black/95 backdrop-blur border-white/10 shadow-lift' : 'bg-black border-transparent'}`}>
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-6" aria-label="Main">
        <Link to="/" className="flex items-center shrink-0" aria-label="Amagoso Books home"><Logo light className="h-9 sm:h-10" /></Link>
        <div className="hidden lg:flex items-center gap-1">
          {PUBLIC_LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} className={({ isActive }) => `relative px-3 py-2 text-[13.5px] font-medium transition-colors ${isActive ? 'text-gold' : 'text-white/75 hover:text-white'}`}>
              {({ isActive }) => <>{l.label}{isActive && <motion.span layoutId="nav-underline" className="absolute left-3 right-3 -bottom-0.5 h-0.5 rounded-full bg-gold" />}</>}
            </NavLink>
          ))}
        </div>
        <div className="hidden lg:flex items-center gap-2">
          {signedIn ? (
            <>
              <Link to={dashboardPath(me)} className="inline-flex items-center gap-2 rounded-lg border border-gold/40 px-4 py-2 text-sm text-gold hover:bg-gold hover:text-charcoal transition-colors"><LayoutDashboard size={15} /> My dashboard</Link>
              <button onClick={logout} className="inline-flex items-center gap-1.5 px-3 py-2 text-sm text-white/60 hover:text-white" aria-label="Sign out"><LogOut size={15} /></button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-sm font-medium text-white/80 hover:text-white px-3 py-2">Sign in</Link>
              <Link to="/register" className="btn-primary text-sm !py-2 !px-5">Register</Link>
            </>
          )}
        </div>
        <button onClick={() => setOpen(!open)} className="lg:hidden p-2 text-white" aria-label="Toggle menu" aria-expanded={open}>{open ? <X size={22} /> : <Menu size={22} />}</button>
      </nav>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="lg:hidden border-t border-white/10 bg-black overflow-hidden">
            <div className="px-4 py-3 space-y-1">
              {PUBLIC_LINKS.map((l) => <Link key={l.to} to={l.to} className="block rounded-lg px-3 py-2.5 text-sm text-white/80 hover:bg-white/5 hover:text-white">{l.label}</Link>)}
              <div className="pt-3 mt-2 border-t border-white/10 flex gap-2">
                {signedIn ? (
                  <>
                    <Link to={dashboardPath(me)} className="flex-1 btn-primary text-sm !py-2.5">Dashboard</Link>
                    <button onClick={logout} className="flex-1 btn-secondary !text-white !border-white/30 text-sm !py-2.5">Sign out</button>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="flex-1 btn-secondary !text-white !border-white/30 text-sm !py-2.5">Sign in</Link>
                    <Link to="/register" className="flex-1 btn-primary text-sm !py-2.5">Register</Link>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}

function Footer() {
  const site = useAsync(() => catalogueApi.siteInfo().catch(() => null), [])
  return (
    <footer className="relative bg-black text-cream/80 overflow-hidden">
            <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-10 grid gap-12 md:grid-cols-[1.3fr_1fr_1fr_1fr]">
        <div>
          <Logo light className="h-16" />
          <p className="mt-5 text-sm leading-relaxed text-cream/70 max-w-xs">A digital home for African literature — in our languages, for our readers and the libraries that serve them.</p>
        </div>
        <div>
          <h2 className="font-sans text-[11px] font-bold uppercase tracking-[0.18em] text-gold mb-4">Read</h2>
          <ul className="space-y-2.5 text-sm">
            {[{ label: 'Browse the catalogue', to: '/browse' }, { label: 'Languages', to: '/languages' }, { label: 'Genres', to: '/genres' }, { label: 'Pricing', to: '/pricing' }].map((l) => <li key={l.to}><Link to={l.to} className="hover:text-white">{l.label}</Link></li>)}
          </ul>
        </div>
        <div>
          <h2 className="font-sans text-[11px] font-bold uppercase tracking-[0.18em] text-gold mb-4">Libraries</h2>
          <ul className="space-y-2.5 text-sm">
            <li><Link to="/libraries" className="hover:text-white">Library subscriptions</Link></li>
            <li><Link to="/libraries#apply" className="hover:text-white">Apply for an account</Link></li>
            <li><Link to="/login" className="hover:text-white">Librarian sign in</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="font-sans text-[11px] font-bold uppercase tracking-[0.18em] text-gold mb-4">Amagoso</h2>
          <ul className="space-y-2.5 text-sm">
            <li><Link to="/about" className="hover:text-white">Our story</Link></li>
            <li><Link to="/contact" className="hover:text-white">Contact & support</Link></li>
            {site.data?.supportEmail && <li className="text-cream/60 break-all">{site.data.supportEmail}</li>}
            {site.data?.supportPhone && <li className="text-cream/60">{site.data.supportPhone}</li>}
          </ul>
        </div>
      </div>
      <div className="relative border-t border-cream/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row gap-2 items-center justify-between text-xs text-cream/50">
          <span>© {new Date().getFullYear()} Amagoso Holdings. All rights reserved.</span>
          <span className="inline-flex items-center gap-2"><Diamond size={6} className="text-gold" /> Rooted in knowledge. Growing Africa's stories.</span>
        </div>
      </div>
    </footer>
  )
}

export function ConfigNotice() {
  if (supabaseConfigured) return null
  return (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 text-sm px-4 py-2 text-center">
      Sign-in is unavailable: set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in frontend/.env.local.
    </div>
  )
}

function MaintenanceBanner() {
  const site = useAsync(() => catalogueApi.siteInfo().catch(() => null), [])
  if (!site.data?.maintenanceMessage) return null
  return <div className="bg-copper-50 border-b border-copper-200 text-copper-800 text-sm px-4 py-2 text-center">{site.data.maintenanceMessage}</div>
}

export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <ConfigNotice />
      <MaintenanceBanner />
      <Navbar />
      <main className="flex-1"><Outlet /></main>
      <Footer />
    </div>
  )
}

// ---------------------------------------------------------------- dashboard chrome
interface NavItem { to: string; label: string; icon: ReactNode; end?: boolean }
interface NavGroup { title: string; items: NavItem[] }

const I = (C: typeof Home) => <C size={17} strokeWidth={1.75} />

export function navigationFor(me: Me): NavGroup[] {
  const groups: NavGroup[] = []

  if (isSuperAdmin(me)) {
    groups.push({
      title: 'Platform',
      items: [
        { to: '/dashboard/super-admin', label: 'Overview', icon: I(Gauge), end: true },
        { to: '/dashboard/super-admin/staff', label: 'Staff, roles & permissions', icon: I(UserCog) },
        { to: '/dashboard/super-admin/plans', label: 'Plans & pricing', icon: I(SlidersHorizontal) },
        { to: '/dashboard/super-admin/settings', label: 'Settings', icon: I(Settings) },
        { to: '/dashboard/super-admin/health', label: 'System health', icon: I(Shield) },
      ],
    })
  }

  if (isOperations(me)) {
    const ops: NavItem[] = []
    if (can(me, 'libraries.manage')) {
      ops.push({ to: '/dashboard/operations', label: 'Operations overview', icon: I(Gauge), end: true })
      ops.push({ to: '/dashboard/operations/applications', label: 'Applications', icon: I(ClipboardCheck) })
    }
    if (canAny(me, 'libraries.manage', 'reports.view')) ops.push({ to: '/dashboard/operations/libraries', label: 'Libraries', icon: I(Building2) })
    if (can(me, 'subscriptions.manage')) ops.push({ to: '/dashboard/operations/subscriptions', label: 'Subscriptions', icon: I(FileClock) })
    if (can(me, 'billing.manage')) ops.push({ to: '/dashboard/operations/invoices', label: 'Invoices', icon: I(FileText) })
    if (canAny(me, 'billing.manage', 'payments.verify')) ops.push({ to: '/dashboard/operations/payments', label: 'Manual payments', icon: I(Wallet) })
    if (isSuperAdmin(me) || canAny(me, 'billing.manage', 'refunds.request')) ops.push({ to: '/dashboard/operations/refunds', label: 'Refunds', icon: I(RotateCcw) })
    if (canAny(me, 'billing.manage', 'transactions.view')) ops.push({ to: '/dashboard/operations/billing', label: 'Billing report', icon: I(BarChart3) })
    if (ops.length) groups.push({ title: 'Library operations', items: ops })
  }

  if (isStaff(me)) {
    const content: NavItem[] = []
    if (me.role === 'AMAGOSO_STAFF') content.push({ to: '/dashboard/admin', label: 'Content overview', icon: I(Gauge), end: true })
    if (can(me, 'books.manage')) content.push({ to: '/dashboard/admin/books', label: 'Books', icon: I(BookOpen) })
    if (can(me, 'catalogue.manage')) {
      content.push({ to: '/dashboard/admin/languages', label: 'Languages', icon: I(Languages) })
      content.push({ to: '/dashboard/admin/genres', label: 'Genres', icon: I(Tags) })
      content.push({ to: '/dashboard/admin/collections', label: 'Collections', icon: I(Layers) })
    }
    if (content.length) groups.push({ title: 'Catalogue', items: content })
  }

  if (isEmployee(me)) {
    const shared: NavItem[] = []
    if (canAny(me, 'support.manage', 'support.content')) shared.push({ to: '/dashboard/support-desk', label: 'Support desk', icon: I(Inbox) })
    if (can(me, 'users.manage')) shared.push({ to: '/dashboard/admin/users', label: 'Users', icon: I(Users) })
    if (can(me, 'transactions.view')) shared.push({ to: '/dashboard/admin/transactions', label: 'Transactions', icon: I(CreditCard) })
    if (can(me, 'reports.view')) shared.push({ to: '/dashboard/admin/reports', label: 'Platform reports', icon: I(BarChart3) })
    if (can(me, 'audit.view')) shared.push({ to: '/dashboard/admin/audit', label: 'Audit log', icon: I(ClipboardList) })
    if (shared.length) groups.push({ title: 'Company', items: shared })
  }

  if (isLibraryAdmin(me)) {
    groups.push({
      title: 'My library',
      items: [
        { to: '/dashboard/library-admin', label: 'Overview', icon: I(Gauge), end: true },
        { to: '/dashboard/library-admin/members', label: 'Members', icon: I(Users) },
        { to: '/dashboard/library-admin/invitations', label: 'Invitations', icon: I(Mail) },
        { to: '/dashboard/library-admin/subscription', label: 'Subscription & invoices', icon: I(CreditCard) },
        { to: '/dashboard/library-admin/activity', label: 'Reading activity', icon: I(FileClock) },
        { to: '/dashboard/library-admin/reports', label: 'Reports', icon: I(BarChart3) },
        { to: '/dashboard/library-admin/profile', label: 'Library profile', icon: I(Building2) },
      ],
    })
  }

  groups.push({
    title: 'Reading',
    items: [
      { to: '/dashboard/reader', label: 'Reading room', icon: I(Home), end: true },
      { to: '/dashboard/reader/library', label: 'My books', icon: I(BookOpen) },
      { to: '/dashboard/reader/history', label: 'History', icon: I(History) },
      { to: '/dashboard/reader/bookmarks', label: 'Bookmarks', icon: I(BookMarked) },
      { to: '/dashboard/reader/discover', label: 'Recommended', icon: I(Sparkles) },
    ],
  })
  groups.push({
    title: 'Account',
    items: [
      { to: '/dashboard/reader/purchases', label: 'Purchases & receipts', icon: I(isLibraryAdmin(me) ? Receipt : ShoppingBag) },
      { to: '/dashboard/reader/invitations', label: 'Library invitations', icon: I(Mail) },
      { to: '/dashboard/support', label: 'Help & support', icon: I(LifeBuoy) },
      { to: '/dashboard/reader/notifications', label: 'Notifications', icon: I(Bell) },
      { to: '/dashboard/settings', label: 'Settings', icon: I(Settings) },
    ],
  })
  return groups
}

const WORKSPACE: Record<string, string> = {
  SUPER_ADMIN: 'Platform control',
  LIBRARY_OPERATIONS_ADMIN: 'Operations workspace',
  AMAGOSO_STAFF: 'Content workspace',
  LIBRARY_ADMIN: 'Librarian workspace',
}

export function DashboardLayout() {
  const { me, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  useEffect(() => setOpen(false), [location.pathname])
  if (!me) return null
  const workspace = WORKSPACE[me.role] ?? (me.libraryAccess ? `Reading via ${me.libraryAccess.libraryName}` : 'Reading room')

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="px-5 pt-6 pb-5 border-b border-cream/10">
        <Link to="/" aria-label="Amagoso Books home"><Logo light className="h-12" /></Link>
        <p className="mt-4 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-eyebrow text-copper-300"><Diamond size={5} className="text-copper-300" />{workspace}</p>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6 scrollbar-hide" aria-label="Dashboard">
        {navigationFor(me).map((g) => (
          <div key={g.title}>
            <p className="px-3 mb-2 text-[10.5px] uppercase tracking-[0.16em] text-cream/40 font-semibold">{g.title}</p>
            <ul className="space-y-0.5">
              {g.items.map((i) => (
                <li key={i.to}>
                  <NavLink to={i.to} end={i.end} className={({ isActive }) => `group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] transition-colors ${isActive ? 'bg-cream/10 text-white' : 'text-cream/70 hover:bg-cream/5 hover:text-white'}`}>
                    {({ isActive }) => <>
                      {isActive && <motion.span layoutId="side-active" className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full bg-copper-300" />}
                      <span className={isActive ? 'text-copper-200' : 'text-cream/50 group-hover:text-cream/80'}>{i.icon}</span>{i.label}
                    </>}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-cream/10 p-4 flex items-center gap-3">
        <div className="h-9 w-9 shrink-0 rounded-full bg-gold text-charcoal grid place-items-center font-display text-lg">{(me.firstName || me.name || me.email).charAt(0).toUpperCase()}</div>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-white truncate">{me.name}</p>
          <p className="text-xs text-cream/50 truncate">{ROLE_LABELS[me.role]}</p>
        </div>
        <button onClick={async () => { await signOut(); navigate('/') }} className="rounded-lg p-2 text-cream/60 hover:bg-cream/10 hover:text-white" aria-label="Sign out" title="Sign out"><LogOut size={16} /></button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-white">
      <ConfigNotice />
      <aside className="fixed inset-y-0 left-0 hidden w-[264px] bg-brown-dark lg:block">{sidebar}</aside>
      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-ink/50" onClick={() => setOpen(false)} aria-hidden />
            <motion.aside initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }} transition={{ type: 'tween', duration: 0.22 }} className="absolute inset-y-0 left-0 w-[264px] bg-brown-dark">{sidebar}</motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="lg:pl-[264px]">
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-sand bg-white/95 backdrop-blur px-4 lg:hidden">
          <button onClick={() => setOpen(true)} className="p-2 text-brown-dark" aria-label="Open menu"><Menu size={22} /></button>
          <Logo className="h-7" />
          <span className="w-8" />
        </header>
        <main className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10"><PageFade key={location.pathname}><Outlet /></PageFade></main>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- guards (UX only — the API enforces every rule)
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, me, profileError, mfaPending } = useAuth()
  const location = useLocation()
  if (mfaPending && status === 'signedIn') return <Navigate to={`/verify?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  if (status === 'initialising') return <div className="min-h-screen grid place-items-center bg-white"><Spinner label="Loading your account" /></div>
  if (status === 'signedOut') return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  if (!me) {
    return (
      <div className="min-h-screen grid place-items-center p-6 text-center bg-white">
        <div>
          <p className="text-charcoal-600 mb-4">{profileError ?? 'We could not load your account.'}</p>
          <button className="btn-secondary text-sm" onClick={() => useAuth.getState().refreshMe()}>Try again</button>
        </div>
      </div>
    )
  }
  return <>{children}</>
}

export function RequireRole({ allow, children }: { allow: (me: Me) => boolean; children: ReactNode }) {
  const { me } = useAuth()
  if (!me) return null
  if (!allow(me)) {
    return (
      <div className="py-20 text-center">
        <Diamond size={12} className="mx-auto text-copper-500 mb-4" />
        <h1 className="font-display text-3xl text-brown-dark">This area isn't part of your role</h1>
        <p className="mt-2 text-sm text-charcoal-500">If you believe you should have access, ask a super administrator to review your role and permissions.</p>
        <Link to={dashboardPath(me)} className="btn-secondary text-sm mt-6">Go to my dashboard</Link>
      </div>
    )
  }
  return <>{children}</>
}

export function DashboardIndex() {
  const { me } = useAuth()
  return <Navigate to={dashboardPath(me)} replace />
}

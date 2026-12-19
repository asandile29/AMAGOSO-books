import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  BarChart3, Bell, BookMarked, BookOpen, Building2, ClipboardList, CreditCard, FileClock, Gauge, History, Home, Languages, Library,
  LayoutDashboard, LogOut, Mail, Menu, Settings, Shield, ShoppingBag, SlidersHorizontal, Tags, UserCog, Users, X, Layers,
} from 'lucide-react'
import { useAuth } from '@/store/auth'
import { can, dashboardPath, isLibraryAdmin, isStaff, isSuperAdmin, ROLE_LABELS } from '@/lib/roles'
import { supabaseConfigured } from '@/lib/supabase'
import type { Me } from '@/lib/types'
import { Spinner } from './ui'

// ---------------------------------------------------------------- public chrome
const PUBLIC_LINKS = [
  { label: 'Browse', to: '/browse' },
  { label: 'Languages', to: '/languages' },
  { label: 'Genres', to: '/genres' },
  { label: 'For Libraries', to: '/libraries' },
  { label: 'Pricing', to: '/pricing' },
  { label: 'About', to: '/about' },
]

function Navbar() {
  const { me, status, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  useEffect(() => setOpen(false), [location.pathname])

  const signedIn = status === 'signedIn'
  const logout = async () => { await signOut(); navigate('/') }

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-brown-border/50">
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between" aria-label="Main">
        <Link to="/" className="flex items-center" aria-label="Amagoso Books home">
          <span className="inline-flex items-center rounded-md bg-[#f4efe6] px-2 py-1"><img src="/AMBLogo.png" alt="Amagoso Books" className="h-7 w-auto" /></span>
        </Link>
        <div className="hidden lg:flex items-center gap-1">
          {PUBLIC_LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} className={({ isActive }) => `px-3 py-2 rounded-lg text-sm font-medium transition-colors ${isActive ? 'text-brown-dark bg-brown-ivory' : 'text-charcoal-500 hover:text-brown-dark hover:bg-brown-ivory'}`}>
              {l.label}
            </NavLink>
          ))}
        </div>
        <div className="hidden lg:flex items-center gap-3">
          {signedIn ? (
            <>
              <Link to={dashboardPath(me)} className="inline-flex items-center gap-2 text-sm text-charcoal-600 hover:text-brown-dark"><LayoutDashboard size={16} /> Dashboard</Link>
              <button onClick={logout} className="inline-flex items-center gap-1.5 text-sm text-charcoal-400 hover:text-brown-dark" aria-label="Sign out"><LogOut size={15} /> Sign out</button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-sm font-medium text-charcoal-600 hover:text-brown-dark px-3 py-1.5">Sign in</Link>
              <Link to="/register" className="btn-primary text-sm !py-2 !px-4">Create account</Link>
            </>
          )}
        </div>
        <button onClick={() => setOpen(!open)} className="lg:hidden p-2 text-brown-dark" aria-label="Toggle menu" aria-expanded={open}>{open ? <X size={22} /> : <Menu size={22} />}</button>
      </nav>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="lg:hidden border-t border-brown-border/50 bg-white overflow-hidden">
            <div className="px-4 py-3 space-y-1">
              {PUBLIC_LINKS.map((l) => <Link key={l.to} to={l.to} className="block rounded-lg px-3 py-2.5 text-sm text-charcoal-600 hover:bg-brown-ivory">{l.label}</Link>)}
              <div className="pt-3 mt-2 border-t border-brown-border/50 flex gap-2">
                {signedIn ? (
                  <>
                    <Link to={dashboardPath(me)} className="flex-1 btn-secondary text-center text-sm !py-2">Dashboard</Link>
                    <button onClick={logout} className="flex-1 rounded-lg border border-brown-border py-2 text-sm text-brown-rich">Sign out</button>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="flex-1 btn-secondary text-center text-sm !py-2">Sign in</Link>
                    <Link to="/register" className="flex-1 btn-primary text-center text-sm !py-2">Create account</Link>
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
  return (
    <footer className="bg-charcoal text-charcoal-300 border-t-4 border-gold">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid gap-10 md:grid-cols-3">
        <div>
          <div className="inline-flex items-center bg-white/95 rounded-lg px-3 py-2 mb-4"><img src="/AMBLogo.png" alt="Amagoso Books" className="h-8 w-auto" /></div>
          <p className="text-sm leading-relaxed text-charcoal-300">Preserving and celebrating African literature across South Africa's official languages.</p>
        </div>
        <div>
          <h2 className="text-white font-display text-base mb-3">Explore</h2>
          <ul className="space-y-2 text-sm">
            {[...PUBLIC_LINKS, { label: 'Contact', to: '/contact' }].map((l) => <li key={l.to}><Link to={l.to} className="hover:text-gold-300">{l.label}</Link></li>)}
          </ul>
        </div>
        <div>
          <h2 className="text-white font-display text-base mb-3">Account</h2>
          <ul className="space-y-2 text-sm">
            <li><Link to="/login" className="hover:text-gold-300">Sign in</Link></li>
            <li><Link to="/register" className="hover:text-gold-300">Create an account</Link></li>
            <li><Link to="/forgot-password" className="hover:text-gold-300">Forgot password</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-charcoal-400">© {new Date().getFullYear()} Amagoso Holdings. All rights reserved.</div>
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

export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <ConfigNotice />
      <Navbar />
      <main className="flex-1"><Outlet /></main>
      <Footer />
    </div>
  )
}

// ---------------------------------------------------------------- dashboard chrome
interface NavItem { to: string; label: string; icon: ReactNode; end?: boolean }
interface NavGroup { title: string; items: NavItem[] }

export function navigationFor(me: Me): NavGroup[] {
  const groups: NavGroup[] = []
  const reading: NavItem[] = [
    { to: '/dashboard/reader', label: 'Overview', icon: <Home size={17} />, end: true },
    { to: '/dashboard/reader/library', label: 'My Library', icon: <BookOpen size={17} /> },
    { to: '/dashboard/reader/history', label: 'Reading history', icon: <History size={17} /> },
    { to: '/dashboard/reader/bookmarks', label: 'Bookmarks', icon: <BookMarked size={17} /> },
    { to: '/dashboard/reader/purchases', label: 'Purchases', icon: <ShoppingBag size={17} /> },
    { to: '/dashboard/reader/notifications', label: 'Notifications', icon: <Bell size={17} /> },
  ]

  if (isLibraryAdmin(me)) {
    groups.push({
      title: 'My library',
      items: [
        { to: '/dashboard/library-admin', label: 'Overview', icon: <Gauge size={17} />, end: true },
        { to: '/dashboard/library-admin/members', label: 'Members', icon: <Users size={17} /> },
        { to: '/dashboard/library-admin/invitations', label: 'Invitations', icon: <Mail size={17} /> },
        { to: '/dashboard/library-admin/subscription', label: 'Subscription', icon: <CreditCard size={17} /> },
        { to: '/dashboard/library-admin/activity', label: 'Reading activity', icon: <FileClock size={17} /> },
        { to: '/dashboard/library-admin/reports', label: 'Reports', icon: <BarChart3 size={17} /> },
        { to: '/dashboard/library-admin/profile', label: 'Library profile', icon: <Building2 size={17} /> },
      ],
    })
  }

  if (isStaff(me)) {
    const admin: NavItem[] = [{ to: '/dashboard/admin', label: 'Overview', icon: <Gauge size={17} />, end: true }]
    if (can(me, 'books.manage') || can(me, 'books.publish')) admin.push({ to: '/dashboard/admin/books', label: 'Books', icon: <BookOpen size={17} /> })
    if (can(me, 'catalogue.manage')) {
      admin.push({ to: '/dashboard/admin/languages', label: 'Languages', icon: <Languages size={17} /> })
      admin.push({ to: '/dashboard/admin/genres', label: 'Genres', icon: <Tags size={17} /> })
      admin.push({ to: '/dashboard/admin/collections', label: 'Collections', icon: <Layers size={17} /> })
    }
    if (can(me, 'libraries.manage')) admin.push({ to: '/dashboard/admin/libraries', label: 'Libraries', icon: <Library size={17} /> })
    if (can(me, 'users.manage')) admin.push({ to: '/dashboard/admin/users', label: 'Users', icon: <Users size={17} /> })
    if (can(me, 'transactions.view')) admin.push({ to: '/dashboard/admin/transactions', label: 'Transactions', icon: <CreditCard size={17} /> })
    if (can(me, 'reports.view')) {
      admin.push({ to: '/dashboard/admin/reports', label: 'Reports', icon: <BarChart3 size={17} /> })
      admin.push({ to: '/dashboard/admin/audit', label: 'Audit log', icon: <ClipboardList size={17} /> })
    }
    groups.push({ title: 'Administration', items: admin })
  }

  if (isSuperAdmin(me)) {
    groups.push({
      title: 'Platform',
      items: [
        { to: '/dashboard/super-admin/staff', label: 'Staff & roles', icon: <UserCog size={17} /> },
        { to: '/dashboard/super-admin/plans', label: 'Plans & pricing', icon: <SlidersHorizontal size={17} /> },
        { to: '/dashboard/super-admin/settings', label: 'Settings', icon: <Settings size={17} /> },
        { to: '/dashboard/super-admin/health', label: 'System health', icon: <Shield size={17} /> },
      ],
    })
  }

  groups.push({ title: 'Reading', items: reading })
  groups.push({ title: 'Account', items: [{ to: '/dashboard/settings', label: 'Account settings', icon: <Settings size={17} /> }] })
  return groups
}

export function DashboardLayout() {
  const { me, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  useEffect(() => setOpen(false), [location.pathname])
  if (!me) return null

  const sidebar = (
    <div className="flex h-full flex-col">
      <Link to="/" className="flex items-center gap-2 px-5 h-16 border-b border-white/10">
        <span className="inline-flex rounded-md bg-[#f4efe6] px-2 py-1"><img src="/AMBLogo.png" alt="Amagoso Books" className="h-6 w-auto" /></span>
      </Link>
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6" aria-label="Dashboard">
        {navigationFor(me).map((g) => (
          <div key={g.title}>
            <p className="px-3 mb-2 text-[11px] uppercase tracking-wider text-gold-200/70 font-semibold">{g.title}</p>
            <ul className="space-y-0.5">
              {g.items.map((i) => (
                <li key={i.to}>
                  <NavLink to={i.to} end={i.end} className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${isActive ? 'bg-white/12 text-white bg-white/10' : 'text-charcoal-100/80 hover:bg-white/5 hover:text-white'}`}>
                    {i.icon}{i.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-white/10 p-4">
        <p className="text-sm text-white truncate">{me.name}</p>
        <p className="text-xs text-gold-200/80">{ROLE_LABELS[me.role]}</p>
        <button onClick={async () => { await signOut(); navigate('/') }} className="mt-3 inline-flex items-center gap-2 text-xs text-charcoal-100/80 hover:text-white"><LogOut size={14} /> Sign out</button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#faf7f2]">
      <aside className="fixed inset-y-0 left-0 hidden w-64 bg-brown-dark lg:block">{sidebar}</aside>
      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} aria-hidden />
            <motion.aside initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }} className="absolute inset-y-0 left-0 w-64 bg-brown-dark">{sidebar}</motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-brown-border/50 bg-white/90 backdrop-blur px-4 lg:hidden">
          <button onClick={() => setOpen(true)} className="p-2 text-brown-dark" aria-label="Open menu"><Menu size={22} /></button>
          <span className="font-display text-brown-dark">Amagoso Books</span>
          <span className="w-8" />
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8"><Outlet /></main>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- guards (UX only — the API enforces every rule)
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, me, profileError } = useAuth()
  const location = useLocation()
  if (status === 'initialising') return <div className="min-h-screen grid place-items-center"><Spinner label="Loading your account" /></div>
  if (status === 'signedOut') return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  if (!me) {
    return (
      <div className="min-h-screen grid place-items-center p-6 text-center">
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
      <div className="py-16 text-center">
        <Shield className="mx-auto text-gold-600 mb-3" size={32} />
        <h1 className="font-display text-xl text-brown-dark">You don't have access to this area</h1>
        <p className="mt-2 text-sm text-charcoal-500">If you believe you should, ask an administrator to update your role.</p>
        <Link to={dashboardPath(me)} className="btn-secondary text-sm inline-block mt-5">Go to my dashboard</Link>
      </div>
    )
  }
  return <>{children}</>
}

export function DashboardIndex() {
  const { me } = useAuth()
  return <Navigate to={dashboardPath(me)} replace />
}

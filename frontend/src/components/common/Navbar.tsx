import { useState, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Menu, X, BookOpen, LogOut, LayoutDashboard } from 'lucide-react'
import { useAuthStore } from '../../store/authStore'

const PUBLIC_NAV_LINKS = [
  { label: 'Home', path: '/' },
  { label: 'Browse', path: '/browse' },
  { label: 'Languages', path: '/languages' },
  { label: 'Genres', path: '/genres' },
  { label: 'For Libraries', path: '/libraries' },
  { label: 'Pricing', path: '/pricing' },
  { label: 'About', path: '/about' },
]

const READER_NAV_LINKS = [
  { label: 'Home', path: '/' },
  { label: 'Browse', path: '/browse' },
  { label: 'Languages', path: '/languages' },
  { label: 'Genres', path: '/genres' },
  { label: 'My Library', path: '/dashboard/reader' },
]

export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const { isAuthenticated, user, logout } = useAuthStore()
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 20)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => setMobileOpen(false), [location.pathname])

  const dashboardPath =
    user?.role === 'admin'
      ? '/dashboard/admin'
      : user?.role === 'librarian'
      ? '/dashboard/librarian'
      : '/dashboard/reader'

  const navLinks = isAuthenticated ? READER_NAV_LINKS : PUBLIC_NAV_LINKS

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled || mobileOpen
          ? 'bg-white/95 shadow-md backdrop-blur-md border-b border-brown-border'
          : 'bg-white/90 backdrop-blur-sm border-b border-transparent'
      }`}
    >
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 md:h-20">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-9 h-9 bg-brown-dark rounded-lg flex items-center justify-center group-hover:scale-105 transition-transform shadow-sm">
              <BookOpen size={20} className="text-white" />
            </div>
            <div>
              <div className="text-brown-dark font-display font-bold text-base leading-tight">AMAGOSO</div>
              <div className="text-brown-rich text-xs font-sans tracking-wider">DIGITAL LIBRARY</div>
            </div>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={`px-3 py-2 rounded-lg text-sm font-sans font-medium transition-all duration-200 ${
                  location.pathname === link.path
                    ? 'text-brown-dark bg-brown-ivory'
                    : 'text-charcoal-500 hover:text-brown-dark hover:bg-brown-ivory'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </div>

          {/* Auth area */}
          <div className="hidden md:flex items-center gap-3">
            {isAuthenticated && user ? (
              <>
                <button
                  onClick={() => navigate(dashboardPath)}
                  className="flex items-center gap-2 text-sm text-charcoal-500 hover:text-brown-dark transition-colors"
                >
                  <LayoutDashboard size={16} />
                  <span className="font-sans">Dashboard</span>
                </button>
                <div className="w-px h-5 bg-brown-border" />
                <span className="text-sm text-charcoal-500 font-sans">{user.name.split(' ')[0]}</span>
                <button
                  onClick={() => { logout(); navigate('/') }}
                  className="flex items-center gap-1.5 text-sm text-charcoal-400 hover:text-brown-dark transition-colors"
                >
                  <LogOut size={15} />
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="text-charcoal-500 hover:text-brown-dark text-sm font-sans font-medium transition-colors px-3 py-1.5">
                  Login
                </Link>
                <Link to="/register" className="btn-primary text-sm py-2 px-4">
                  Get Access
                </Link>
              </>
            )}
          </div>

          {/* Mobile toggle */}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="md:hidden text-white p-2"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-white border-t border-brown-border"
          >
            <div className="px-4 py-4 space-y-1">
              {navLinks.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`block px-4 py-3 rounded-lg text-sm font-sans transition-colors ${
                    location.pathname === link.path
                      ? 'text-brown-dark bg-brown-ivory'
                      : 'text-charcoal-500 hover:text-brown-dark hover:bg-brown-ivory'
                  }`}
                >
                  {link.label}
                </Link>
              ))}
              <div className="pt-3 border-t border-brown-border flex gap-3">
                {isAuthenticated ? (
                  <>
                    <Link to={dashboardPath} className="flex-1 btn-secondary text-center text-sm py-2">
                      Dashboard
                    </Link>
                    <button onClick={() => { logout(); navigate('/') }} className="flex-1 text-brown-rich text-sm border border-brown-border rounded-lg py-2 bg-white">
                      Logout
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="flex-1 btn-secondary text-center text-sm py-2">Login</Link>
                    <Link to="/register" className="flex-1 btn-primary text-center text-sm py-2">Get Access</Link>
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

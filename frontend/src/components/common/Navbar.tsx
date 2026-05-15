import { useState, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Menu, X, BookOpen, LogOut, LayoutDashboard } from 'lucide-react'
import { useAuthStore } from '../../store/authStore'

const NAV_LINKS = [
  { label: 'Browse Books', path: '/browse' },
  { label: 'Languages', path: '/languages' },
  { label: 'Libraries', path: '/libraries' },
  { label: 'Authors', path: '/authors' },
  { label: 'About', path: '/about' },
  { label: 'Contact', path: '/contact' },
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

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled || mobileOpen
          ? 'bg-charcoal shadow-xl'
          : 'bg-charcoal/95 backdrop-blur-sm'
      }`}
    >
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 md:h-20">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-9 h-9 bg-gold rounded-lg flex items-center justify-center group-hover:scale-105 transition-transform">
              <BookOpen size={20} className="text-charcoal" />
            </div>
            <div>
              <div className="text-white font-display font-bold text-base leading-tight">AMAGOSO</div>
              <div className="text-gold text-xs font-sans tracking-wider">DIGITAL LIBRARY</div>
            </div>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={`px-3 py-2 rounded-lg text-sm font-sans font-medium transition-all duration-200 ${
                  location.pathname === link.path
                    ? 'text-gold bg-white/10'
                    : 'text-charcoal-200 hover:text-gold hover:bg-white/5'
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
                  className="flex items-center gap-2 text-sm text-charcoal-200 hover:text-gold transition-colors"
                >
                  <LayoutDashboard size={16} />
                  <span className="font-sans">Dashboard</span>
                </button>
                <div className="w-px h-5 bg-white/20" />
                <span className="text-sm text-charcoal-300 font-sans">{user.name.split(' ')[0]}</span>
                <button
                  onClick={() => { logout(); navigate('/') }}
                  className="flex items-center gap-1.5 text-sm text-charcoal-400 hover:text-red-400 transition-colors"
                >
                  <LogOut size={15} />
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="text-charcoal-200 hover:text-gold text-sm font-sans font-medium transition-colors px-3 py-1.5">
                  Login
                </Link>
                <Link to="/register" className="btn-primary text-sm py-2 px-4">
                  Register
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
            className="md:hidden bg-charcoal border-t border-white/10"
          >
            <div className="px-4 py-4 space-y-1">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`block px-4 py-3 rounded-lg text-sm font-sans transition-colors ${
                    location.pathname === link.path
                      ? 'text-gold bg-white/10'
                      : 'text-charcoal-200 hover:text-gold hover:bg-white/5'
                  }`}
                >
                  {link.label}
                </Link>
              ))}
              <div className="pt-3 border-t border-white/10 flex gap-3">
                {isAuthenticated ? (
                  <>
                    <Link to={dashboardPath} className="flex-1 btn-secondary text-center text-sm py-2">
                      Dashboard
                    </Link>
                    <button onClick={() => { logout(); navigate('/') }} className="flex-1 text-red-400 text-sm border border-red-400/30 rounded-lg py-2">
                      Logout
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="flex-1 btn-secondary text-center text-sm py-2">Login</Link>
                    <Link to="/register" className="flex-1 btn-primary text-center text-sm py-2">Register</Link>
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

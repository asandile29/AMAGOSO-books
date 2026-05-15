import { Link, useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { BookOpen, LogOut, X } from 'lucide-react'
import { useAuthStore } from '../../store/authStore'

interface NavItem {
  icon: React.ElementType
  label: string
  path: string
}

interface DashboardSidebarProps {
  navItems: NavItem[]
  mobileOpen?: boolean
  onClose?: () => void
}

export default function DashboardSidebar({ navItems, mobileOpen, onClose }: DashboardSidebarProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuthStore()

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  const content = (
    <div className="flex flex-col h-full bg-charcoal">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-gold rounded-lg flex items-center justify-center">
            <BookOpen size={16} className="text-charcoal" />
          </div>
          <div>
            <div className="text-white font-display font-bold text-sm leading-none">AMAGOSO</div>
            <div className="text-gold text-xs font-sans tracking-wider">LIBRARY</div>
          </div>
        </Link>
        {onClose && (
          <button onClick={onClose} className="text-charcoal-400 hover:text-white md:hidden">
            <X size={18} />
          </button>
        )}
      </div>

      {/* User info */}
      <div className="px-5 py-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-gold/20 border border-gold/30 flex items-center justify-center text-lg">
            {user?.avatar || '👤'}
          </div>
          <div className="overflow-hidden">
            <div className="text-white font-sans font-semibold text-sm truncate">{user?.name}</div>
            <div className="text-charcoal-400 text-xs font-sans capitalize">{user?.role}</div>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map(({ icon: Icon, label, path }) => {
          const active = location.pathname === path
          return (
            <Link key={path} to={path}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-sans transition-all ${
                active
                  ? 'bg-gold text-charcoal font-semibold'
                  : 'text-charcoal-300 hover:bg-white/8 hover:text-white'
              }`}>
              <Icon size={17} />
              {label}
            </Link>
          )
        })}
      </nav>

      {/* Bottom */}
      <div className="px-3 py-4 border-t border-white/10 space-y-1">
        <Link to="/" className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-sans text-charcoal-400 hover:text-white hover:bg-white/8 transition-all">
          <BookOpen size={17} /> Browse Library
        </Link>
        <button onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-sans text-charcoal-400 hover:text-red-400 hover:bg-red-400/5 transition-all">
          <LogOut size={17} /> Sign Out
        </button>
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden md:flex flex-col w-60 shrink-0 border-r border-white/10 h-screen sticky top-0">
        {content}
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="absolute inset-0 bg-black/60" onClick={onClose} />
          <motion.aside initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }}
            className="relative w-64 h-full">
            {content}
          </motion.aside>
        </div>
      )}
    </>
  )
}

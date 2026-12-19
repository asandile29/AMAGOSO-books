import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { BookOpen, Bookmark, Clock, Star, Menu, BarChart2, Search, User as UserIcon } from 'lucide-react'
import { useAuthStore, dashboardPathForRole } from '../store/authStore'
import { useBooksStore } from '../store/booksStore'
import DashboardSidebar from '../components/dashboard/DashboardSidebar'
import StatCard from '../components/dashboard/StatCard'

// library_user has no billing/subscription/admin visibility — enforced here and server-side.
const NAV = [
  { icon: BarChart2, label: 'Library Home', path: '/dashboard/library' },
  { icon: Search, label: 'Library Catalogue', path: '/dashboard/library/catalogue' },
  { icon: BookOpen, label: 'Continue Reading', path: '/dashboard/library/continue-reading' },
  { icon: Bookmark, label: 'Bookmarks', path: '/dashboard/library/bookmarks' },
  { icon: Clock, label: 'Reading History', path: '/dashboard/library/history' },
  { icon: UserIcon, label: 'My Profile', path: '/dashboard/library/profile' },
]

export default function LibraryUserDashboard() {
  const { user, isAuthenticated } = useAuthStore()
  const { books } = useBooksStore()
  const [mobileOpen, setMobileOpen] = useState(false)

  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (user?.role !== 'library_user') return <Navigate to={dashboardPathForRole(user!.role)} replace />

  const savedBooks = books.filter((b) => user?.savedBooks.includes(b.id))
  const historyBooks = books.filter((b) => user?.readingHistory.includes(b.id))
  const recommended = books.filter((b) => b.featured && !user?.readingHistory.includes(b.id)).slice(0, 4)

  return (
    <div className="flex min-h-screen bg-charcoal-50">
      <DashboardSidebar navItems={NAV} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />

      <main className="flex-1 overflow-y-auto">
        {/* Top bar */}
        <div className="bg-white border-b border-charcoal-100 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="md:hidden text-charcoal-400 hover:text-charcoal">
              <Menu size={20} />
            </button>
            <div>
              <h1 className="font-display font-bold text-charcoal text-lg leading-tight">{user?.institution || 'Library'} Home</h1>
              <p className="text-charcoal-400 text-xs font-sans">Welcome back, {user?.name.split(' ')[0]} — access via your library's license</p>
            </div>
          </div>
          <Link to="/dashboard/library/catalogue" className="btn-primary text-xs py-2 px-4">Browse Catalogue</Link>
        </div>

        <div className="p-6 space-y-8">
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <StatCard icon={BookOpen} label="Books Read" value={historyBooks.length} index={0} accent />
            <StatCard icon={Bookmark} label="Bookmarked Books" value={savedBooks.length} index={1} />
            <StatCard icon={Clock} label="Reading Hours" value="6h 45m" index={2} />
          </div>

          {/* Continue reading */}
          {historyBooks.length > 0 && (
            <section>
              <h2 className="font-display font-bold text-charcoal text-lg mb-4">Continue Reading</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {historyBooks.map((book, i) => (
                  <motion.div key={book.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
                    <Link to={`/dashboard/library/books/${book.id}`} className="bg-white rounded-xl border border-charcoal-100 p-4 flex items-center gap-4 hover:shadow-md hover:border-gold/30 transition-all block">
                      <div className="w-12 h-16 rounded-lg shrink-0 flex items-center justify-center text-xs text-white font-display font-bold text-center leading-tight p-1"
                        style={{ backgroundColor: book.coverColor }}>
                        {book.title.slice(0, 12)}
                      </div>
                      <div className="overflow-hidden">
                        <h3 className="font-sans font-semibold text-charcoal text-sm leading-tight line-clamp-2 mb-1">{book.title}</h3>
                        <p className="text-charcoal-400 text-xs font-sans mb-2">{book.author}</p>
                        <div className="w-full bg-charcoal-100 rounded-full h-1.5">
                          <div className="bg-gold h-1.5 rounded-full" style={{ width: `${30 + i * 20}%` }} />
                        </div>
                        <p className="text-charcoal-400 text-xs font-sans mt-1">{30 + i * 20}% complete</p>
                      </div>
                    </Link>
                  </motion.div>
                ))}
              </div>
            </section>
          )}

          {/* Bookmarks */}
          {savedBooks.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display font-bold text-charcoal text-lg">Bookmarks</h2>
                <Link to="/dashboard/library/catalogue" className="text-gold text-xs font-sans font-semibold hover:underline">Browse more →</Link>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {savedBooks.map((book, i) => (
                  <motion.div key={book.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
                    <Link to={`/dashboard/library/books/${book.id}`}
                      className="bg-white rounded-xl border border-charcoal-100 overflow-hidden hover:shadow-md hover:border-gold/30 transition-all block">
                      <div className="h-24 flex items-center justify-center text-xs text-white font-display font-bold text-center p-2 leading-tight"
                        style={{ backgroundColor: book.coverColor }}>
                        {book.title.slice(0, 20)}
                      </div>
                      <div className="p-3">
                        <p className="font-sans font-semibold text-charcoal text-xs line-clamp-2 leading-tight">{book.title}</p>
                        <div className="flex items-center gap-1 mt-1.5">
                          <Star size={10} className="text-gold fill-gold" />
                          <span className="text-charcoal-400 text-xs font-sans">{book.rating}</span>
                        </div>
                      </div>
                    </Link>
                  </motion.div>
                ))}
              </div>
            </section>
          )}

          {/* Recommended from library's licensed catalogue */}
          <section>
            <h2 className="font-display font-bold text-charcoal text-lg mb-4">From Your Library's Collection</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {recommended.map((book, i) => (
                <motion.div key={book.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
                  <Link to={`/dashboard/library/books/${book.id}`}
                    className="bg-white rounded-xl border border-charcoal-100 p-4 flex items-start gap-4 hover:shadow-md hover:border-gold/30 transition-all block">
                    <div className="w-12 h-16 rounded-lg shrink-0 flex items-center justify-center text-xs text-white font-display font-bold text-center p-1 leading-tight"
                      style={{ backgroundColor: book.coverColor }}>
                      {book.title.slice(0, 10)}
                    </div>
                    <div>
                      <h3 className="font-sans font-semibold text-charcoal text-sm line-clamp-2 mb-1 leading-tight">{book.title}</h3>
                      <p className="text-charcoal-400 text-xs font-sans mb-1">{book.author}</p>
                      <span className="bg-charcoal-50 text-charcoal-500 text-xs font-sans px-2 py-0.5 rounded-full">{book.language}</span>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}

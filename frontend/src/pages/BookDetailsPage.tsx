import { useParams, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Star, BookOpen, Calendar, Hash, Globe, ArrowLeft, BookMarked, Share2 } from 'lucide-react'
import { useBooksStore } from '../store/booksStore'
import { useAuthStore } from '../store/authStore'
import BookCard from '../components/books/BookCard'

export default function BookDetailsPage() {
  const { id } = useParams<{ id: string }>()
  const { getBookById, books } = useBooksStore()
  const { isAuthenticated } = useAuthStore()
  const book = getBookById(id || '')

  if (!book) {
    return (
      <div className="min-h-screen pt-24 flex items-center justify-center">
        <div className="text-center">
          <div className="text-5xl mb-4">📚</div>
          <h2 className="font-display font-bold text-2xl text-charcoal mb-2">Book Not Found</h2>
          <Link to="/browse" className="btn-primary text-sm mt-4 inline-block">Back to Browse</Link>
        </div>
      </div>
    )
  }

  const similar = books.filter((b) => b.language === book.language && b.id !== book.id).slice(0, 4)

  const COVER_PATTERNS: Record<string, string> = {
    geometric: 'repeating-linear-gradient(45deg, rgba(255,255,255,0.05) 0px, rgba(255,255,255,0.05) 2px, transparent 2px, transparent 12px)',
    waves: 'repeating-linear-gradient(135deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 10px)',
    dots: 'radial-gradient(circle, rgba(255,255,255,0.12) 1px, transparent 1px)',
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-screen bg-white pt-20">
      {/* Back nav */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Link to="/browse" className="flex items-center gap-2 text-charcoal-400 hover:text-charcoal text-sm font-sans transition-colors">
          <ArrowLeft size={16} /> Back to Browse
        </Link>
      </div>

      {/* Main content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
          {/* Cover */}
          <div className="md:col-span-1">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="sticky top-28"
            >
              <div
                className="w-full max-w-xs mx-auto aspect-[2/3] rounded-xl overflow-hidden shadow-2xl border-b-4 border-gold"
                style={{ backgroundColor: book.coverColor }}
              >
                <div className="absolute inset-0" style={{ backgroundImage: COVER_PATTERNS[book.coverPattern] || COVER_PATTERNS.geometric, backgroundSize: '20px 20px' }} />
                <div className="relative h-full flex flex-col items-center justify-center p-6 text-center">
                  <div className="w-10 h-px bg-gold/60 mb-4" />
                  <h2 className="text-white font-display font-bold text-lg leading-tight mb-3">{book.title}</h2>
                  <div className="w-10 h-px bg-gold/60 mb-3" />
                  <p className="text-white/70 text-sm font-sans">{book.author}</p>
                </div>
              </div>

              {isAuthenticated ? (
                <div className="mt-6 flex gap-3">
                  <button className="flex-1 btn-primary text-sm py-2.5 flex items-center justify-center gap-2">
                    <BookOpen size={16} /> Read Now
                  </button>
                  <button className="w-11 h-11 border border-charcoal-200 hover:border-gold rounded-lg flex items-center justify-center text-charcoal-400 hover:text-gold transition-colors">
                    <BookMarked size={17} />
                  </button>
                  <button className="w-11 h-11 border border-charcoal-200 hover:border-gold rounded-lg flex items-center justify-center text-charcoal-400 hover:text-gold transition-colors">
                    <Share2 size={17} />
                  </button>
                </div>
              ) : (
                <div className="mt-6 bg-brown-warm border border-brown-border rounded-xl p-4">
                  <p className="font-display text-brown-dark text-lg mb-1">Start Reading with Amagoso</p>
                  <p className="text-charcoal-500 text-sm font-sans mb-4">Create an account or sign in to access this book.</p>
                  <div className="flex gap-3">
                    <Link to="/register" className="btn-primary text-sm py-2.5 flex-1 text-center">Create Account</Link>
                    <Link to="/login" className="btn-secondary text-sm py-2.5 flex-1 text-center">Sign In</Link>
                  </div>
                </div>
              )}
            </motion.div>
          </div>

          {/* Info */}
          <div className="md:col-span-2">
            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }}>
              <div className="flex flex-wrap gap-2 mb-4">
                <span className="bg-gold/10 text-gold-700 text-xs font-sans font-semibold px-3 py-1 rounded-full">{book.language}</span>
                <span className="bg-charcoal-50 text-charcoal-500 text-xs font-sans px-3 py-1 rounded-full">{book.genre}</span>
                {book.featured && <span className="bg-gold text-charcoal text-xs font-sans font-semibold px-3 py-1 rounded-full">✦ Featured</span>}
              </div>

              <h1 className="font-display font-bold text-charcoal text-3xl md:text-4xl leading-tight mb-2">{book.title}</h1>
              <p className="text-gold-700 font-sans text-lg font-semibold mb-4">{book.author}</p>

              <div className="flex items-center gap-2 mb-6">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} size={16} className={s <= Math.round(book.rating) ? 'text-gold fill-gold' : 'text-charcoal-200'} />
                ))}
                <span className="text-charcoal font-sans font-semibold text-sm ml-1">{book.rating.toFixed(1)}</span>
                <span className="text-charcoal-400 text-sm font-sans">({book.ratingCount.toLocaleString()} reviews)</span>
              </div>

              <p className="font-body text-charcoal-700 text-base leading-relaxed mb-8">{book.description}</p>

              {/* Metadata grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-8 p-5 bg-charcoal-50 rounded-xl border border-charcoal-100">
                {[
                  { icon: Globe, label: 'Language', value: book.language },
                  { icon: BookOpen, label: 'Pages', value: book.pages },
                  { icon: Calendar, label: 'Published', value: book.publicationYear },
                  { icon: Hash, label: 'ISBN', value: book.isbn },
                  { icon: BookMarked, label: 'Publisher', value: book.publisher },
                  { icon: Star, label: 'Genre', value: book.genre },
                ].map(({ icon: Icon, label, value }) => (
                  <div key={label}>
                    <div className="flex items-center gap-1.5 text-charcoal-400 text-xs font-sans mb-0.5">
                      <Icon size={12} /> {label}
                    </div>
                    <div className="text-charcoal font-sans font-medium text-sm">{value}</div>
                  </div>
                ))}
              </div>

              {/* Tags */}
              <div className="flex flex-wrap gap-2 mb-8">
                {book.tags.map((tag) => (
                  <span key={tag} className="bg-white border border-charcoal-100 text-charcoal-500 text-xs font-sans px-3 py-1 rounded-full hover:border-gold/50 cursor-pointer transition-colors">
                    #{tag}
                  </span>
                ))}
              </div>

              <div className="bg-charcoal rounded-xl p-5 border-l-4 border-gold">
                <p className="text-gold font-sans font-semibold text-sm mb-1">Explore Freely. Unlock Reading Access When Ready.</p>
                <p className="text-charcoal-400 text-xs font-sans">The catalogue is open to everyone. Personal reading features and full book access require account access.</p>
                <Link to="/register" className="mt-3 inline-block text-xs text-gold font-semibold hover:underline">
                  Get access →
                </Link>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Similar books */}
        {similar.length > 0 && (
          <div className="mt-20">
            <h2 className="font-display font-bold text-charcoal text-2xl mb-6">More in {book.language}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {similar.map((b, i) => <BookCard key={b.id} book={b} index={i} />)}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  )
}

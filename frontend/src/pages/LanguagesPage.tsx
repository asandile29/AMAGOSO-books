import { useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useBooksStore } from '../store/booksStore'
import BookCard from '../components/books/BookCard'
import { LANGUAGES_LIST } from '../data/seed'
import type { Language } from '../types'

export default function LanguagesPage() {
  const [searchParams] = useSearchParams()
  const [activeLang, setActiveLang] = useState<Language | null>(
    (searchParams.get('lang') as Language) || null
  )
  const { books } = useBooksStore()

  const filteredBooks = activeLang
    ? books.filter((b) => b.language === activeLang)
    : []

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-screen bg-white pt-20">
      <div className="bg-charcoal py-14 border-b-4 border-gold/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-gold font-sans font-semibold text-sm tracking-widest uppercase mb-2">Collections</p>
          <h1 className="text-white font-display font-bold text-3xl md:text-4xl mb-3">Language Collections</h1>
          <p className="text-charcoal-300 font-body text-base max-w-2xl">
            South Africa's constitutional commitment to 11 official languages is a living heritage. Explore literature in every tongue.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Language grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 mb-12">
          {LANGUAGES_LIST.map((lang, i) => {
            const count = books.filter((b) => b.language === lang.name).length
            const isActive = activeLang === lang.name
            return (
              <motion.button
                key={lang.name}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                onClick={() => setActiveLang(isActive ? null : lang.name as Language)}
                className={`p-5 rounded-xl border-2 text-left transition-all ${
                  isActive
                    ? 'border-gold bg-gold/5 shadow-md'
                    : 'border-charcoal-100 bg-white hover:border-gold/40 hover:shadow-sm'
                }`}
              >
                <div className="flex items-center gap-2.5 mb-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: lang.color }} />
                  <span className={`font-display font-semibold text-sm ${isActive ? 'text-gold-700' : 'text-charcoal'}`}>
                    {lang.name}
                  </span>
                </div>
                <p className="text-charcoal-400 text-xs font-sans mb-1">{lang.region}</p>
                <p className="text-charcoal-600 text-xs font-sans font-semibold">
                  {count} {count === 1 ? 'title' : 'titles'}
                </p>
              </motion.button>
            )
          })}
        </div>

        {/* Books for selected language */}
        {activeLang && (
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display font-bold text-charcoal text-2xl">
                {activeLang} Collection
                <span className="text-charcoal-400 text-base font-sans font-normal ml-2">
                  ({filteredBooks.length} titles)
                </span>
              </h2>
              <Link to={`/browse?lang=${activeLang}`} className="text-gold text-sm font-sans font-semibold hover:underline">
                View all →
              </Link>
            </div>
            {filteredBooks.length === 0 ? (
              <div className="text-center py-16 bg-charcoal-50 rounded-xl">
                <div className="text-4xl mb-3">📖</div>
                <p className="text-charcoal-400 font-sans">More titles coming soon for this language.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {filteredBooks.map((book, i) => <BookCard key={book.id} book={book} index={i} />)}
              </div>
            )}
          </motion.div>
        )}

        {!activeLang && (
          <div className="text-center py-16 bg-charcoal-50 rounded-xl">
            <div className="text-4xl mb-3">🌍</div>
            <h3 className="font-display font-semibold text-charcoal text-xl mb-2">Select a Language</h3>
            <p className="text-charcoal-400 font-sans text-sm">Choose one of the 11 official languages above to explore that collection.</p>
          </div>
        )}
      </div>
    </motion.div>
  )
}

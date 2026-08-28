import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { useBooksStore } from '../store/booksStore'
import BookCard from '../components/books/BookCard'
import { BookCardSkeleton } from '../components/common/Skeletons'
import type { Language, Genre } from '../types'

const LANGUAGES: (Language | 'All')[] = ['All', 'isiZulu', 'isiXhosa', 'English', 'Afrikaans', 'Sepedi', 'Sesotho', 'Setswana', 'siSwati', 'Tshivenda', 'Xitsonga', 'isiNdebele']
const GENRES: (Genre | 'All')[] = ['All', 'Folk Tales', 'History', 'Poetry', 'Fiction', 'Biography', 'Children', 'Academic', 'Business', 'Philosophy', 'Heritage']
const PER_PAGE = 12

export default function BrowsePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { books, searchQuery, selectedLanguage, selectedGenre, setSearchQuery, setSelectedLanguage, setSelectedGenre, getFilteredBooks } = useBooksStore()
  const [localQuery, setLocalQuery] = useState(searchQuery)
  const [currentPage, setCurrentPage] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [showFilters, setShowFilters] = useState(false)

  useEffect(() => {
    const q = searchParams.get('q') || ''
    const lang = searchParams.get('lang') as Language | null
    const genre = searchParams.get('genre') as Genre | null
    if (q) { setLocalQuery(q); setSearchQuery(q) }
    if (lang && LANGUAGES.includes(lang)) setSelectedLanguage(lang)
    if (genre && GENRES.includes(genre)) setSelectedGenre(genre)
    const t = setTimeout(() => setIsLoading(false), 500)
    return () => clearTimeout(t)
  }, [searchParams, setSearchQuery, setSelectedGenre, setSelectedLanguage])

  const filtered = getFilteredBooks()
  const totalPages = Math.ceil(filtered.length / PER_PAGE)
  const paginated = filtered.slice((currentPage - 1) * PER_PAGE, currentPage * PER_PAGE)

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setSearchQuery(localQuery)
    setCurrentPage(1)
  }

  const clearFilters = () => {
    setLocalQuery('')
    setSearchQuery('')
    setSelectedLanguage('All')
    setSelectedGenre('All')
    setCurrentPage(1)
    setSearchParams({})
  }

  const hasFilters = localQuery || selectedLanguage !== 'All' || selectedGenre !== 'All'

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-screen bg-charcoal-50 pt-20">
      {/* Header */}
      <div className="bg-charcoal py-12 border-b-4 border-gold/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            className="text-white font-display font-bold text-3xl md:text-4xl mb-2">
            Browse the Collection
          </motion.h1>
          <p className="text-charcoal-300 font-body text-base mb-6">
            {books.length} titles across all 11 official South African languages
          </p>

          {/* Search */}
          <form onSubmit={handleSearch} className="flex gap-0 max-w-xl shadow-lg">
            <div className="flex-1 relative">
              <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-charcoal-400" />
              <input
                type="text"
                value={localQuery}
                onChange={(e) => setLocalQuery(e.target.value)}
                placeholder="Search books, languages and genres..."
                className="w-full pl-10 pr-4 py-3 bg-white text-charcoal rounded-l-lg font-sans text-sm focus:outline-none focus:ring-2 focus:ring-gold focus:ring-inset"
              />
            </div>
            <button type="submit" className="bg-gold hover:bg-gold-600 text-charcoal font-sans font-semibold px-5 py-3 rounded-r-lg transition-colors text-sm">
              Search
            </button>
            <button type="button" onClick={() => setShowFilters(!showFilters)}
              className="ml-2 bg-white/10 hover:bg-white/20 text-white px-4 py-3 rounded-lg transition-colors flex items-center gap-2 text-sm font-sans">
              <SlidersHorizontal size={16} /> Filters
            </button>
          </form>

          {/* Filters */}
          {showFilters && (
            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
              className="mt-4 flex flex-wrap gap-3">
              <div>
                <label className="text-charcoal-400 text-xs font-sans mb-1 block">Language</label>
                <select
                  value={selectedLanguage}
                  onChange={(e) => { setSelectedLanguage(e.target.value as Language | 'All'); setCurrentPage(1) }}
                  className="bg-white/10 text-white border border-white/20 rounded-lg px-3 py-2 text-sm font-sans focus:outline-none focus:border-gold"
                >
                  {LANGUAGES.map((l) => <option key={l} value={l} className="text-charcoal bg-white">{l}</option>)}
                </select>
              </div>
              <div>
                <label className="text-charcoal-400 text-xs font-sans mb-1 block">Genre</label>
                <select
                  value={selectedGenre}
                  onChange={(e) => { setSelectedGenre(e.target.value as Genre | 'All'); setCurrentPage(1) }}
                  className="bg-white/10 text-white border border-white/20 rounded-lg px-3 py-2 text-sm font-sans focus:outline-none focus:border-gold"
                >
                  {GENRES.map((g) => <option key={g} value={g} className="text-charcoal bg-white">{g}</option>)}
                </select>
              </div>
              {hasFilters && (
                <div className="flex items-end">
                  <button onClick={clearFilters}
                    className="flex items-center gap-1.5 text-red-400 hover:text-red-300 text-sm font-sans py-2 transition-colors">
                    <X size={14} /> Clear filters
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </div>
      </div>

      {/* Results */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {/* Active filter chips */}
        {(selectedLanguage !== 'All' || selectedGenre !== 'All') && (
          <div className="flex flex-wrap gap-2 mb-6">
            {selectedLanguage !== 'All' && (
              <span className="bg-gold/10 border border-gold/30 text-gold-700 text-xs font-sans px-3 py-1 rounded-full flex items-center gap-1">
                {selectedLanguage}
                <button onClick={() => setSelectedLanguage('All')}><X size={12} /></button>
              </span>
            )}
            {selectedGenre !== 'All' && (
              <span className="bg-gold/10 border border-gold/30 text-gold-700 text-xs font-sans px-3 py-1 rounded-full flex items-center gap-1">
                {selectedGenre}
                <button onClick={() => setSelectedGenre('All')}><X size={12} /></button>
              </span>
            )}
          </div>
        )}

        <div className="flex items-center justify-between mb-6">
          <p className="text-charcoal-500 text-sm font-sans">
            Showing <strong>{paginated.length}</strong> of <strong>{filtered.length}</strong> results
          </p>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {Array.from({ length: 12 }).map((_, i) => <BookCardSkeleton key={i} />)}
          </div>
        ) : paginated.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-5xl mb-4">📚</div>
            <h3 className="font-display font-semibold text-charcoal text-xl mb-2">No books found</h3>
            <p className="text-charcoal-400 font-sans text-sm mb-4">Try adjusting your search or filters</p>
            <button onClick={clearFilters} className="btn-primary text-sm">Clear all filters</button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {paginated.map((book, i) => <BookCard key={book.id} book={book} index={i} />)}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex justify-center gap-2 mt-10">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-4 py-2 rounded-lg border border-charcoal-200 text-sm font-sans disabled:opacity-40 hover:border-gold hover:text-gold transition-colors"
            >
              Previous
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <button
                key={page}
                onClick={() => setCurrentPage(page)}
                className={`w-9 h-9 rounded-lg text-sm font-sans transition-colors ${
                  currentPage === page
                    ? 'bg-gold text-charcoal font-semibold'
                    : 'border border-charcoal-200 hover:border-gold hover:text-gold'
                }`}
              >
                {page}
              </button>
            ))}
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-4 py-2 rounded-lg border border-charcoal-200 text-sm font-sans disabled:opacity-40 hover:border-gold hover:text-gold transition-colors"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </motion.div>
  )
}

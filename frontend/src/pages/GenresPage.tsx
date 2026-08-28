import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import BookCard from '../components/books/BookCard'
import { useBooksStore } from '../store/booksStore'
import type { Genre } from '../types'

export default function GenresPage() {
  const { books } = useBooksStore()
  const [activeGenre, setActiveGenre] = useState<Genre | null>(null)

  const genres = useMemo(() => {
    return Array.from(new Set(books.map((b) => b.genre))) as Genre[]
  }, [books])

  const filtered = activeGenre ? books.filter((b) => b.genre === activeGenre) : []

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-screen bg-brown-ivory pt-20">
      <section className="bg-brown-dark py-14 border-b border-brown-rich">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-gold text-sm font-sans tracking-[0.18em] uppercase mb-2">Browse by Genre</p>
          <h1 className="text-brown-warm font-display text-4xl mb-3">Explore Genres</h1>
          <p className="text-charcoal-200 font-sans max-w-2xl">
            Discover stories by form and mood, from poetry and traditional stories to contemporary fiction.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-wrap gap-2.5 mb-8">
          {genres.map((genre) => {
            const selected = activeGenre === genre
            return (
              <button
                key={genre}
                onClick={() => setActiveGenre(selected ? null : genre)}
                className={`px-4 py-2 rounded-full border text-sm font-sans transition-colors ${
                  selected
                    ? 'bg-brown-dark text-brown-warm border-brown-dark'
                    : 'bg-brown-warm text-charcoal-600 border-brown-border hover:border-brown-rich'
                }`}
              >
                {genre}
              </button>
            )
          })}
        </div>

        {activeGenre ? (
          <div>
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-2xl text-brown-dark">{activeGenre}</h2>
              <Link to={`/browse?genre=${encodeURIComponent(activeGenre)}`} className="text-sm font-sans text-brown-rich hover:text-brown-dark">
                Open in Browse
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {filtered.map((book, i) => (
                <BookCard key={book.id} book={book} index={i} />
              ))}
            </div>
          </div>
        ) : (
          <div className="bg-brown-warm border border-brown-border rounded-2xl p-10 text-center">
            <h3 className="font-display text-2xl text-brown-dark mb-2">Select a Genre</h3>
            <p className="font-sans text-charcoal-500">Choose a genre above to browse its catalogue.</p>
          </div>
        )}
      </section>
    </motion.div>
  )
}

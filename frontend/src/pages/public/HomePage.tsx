import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Search } from 'lucide-react'
import { catalogueApi } from '@/lib/api'
import { useAsync } from '@/lib/useAsync'
import { BookCard, BookCover } from '@/components/books'
import { ErrorState } from '@/components/ui'
import type { BookSummary } from '@/lib/types'

function Row({ title, books, to }: { title: string; books: BookSummary[]; to: string }) {
  if (books.length === 0) return null
  return (
    <section>
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display text-2xl text-brown-dark">{title}</h2>
        <Link to={to} className="text-sm text-brown-rich hover:text-brown-dark">View all</Link>
      </div>
      <div className="flex gap-5 overflow-x-auto pb-3 scrollbar-hide">
        {books.map((b, i) => <div key={b.id} className="min-w-[160px] max-w-[160px]"><BookCard book={b} index={i} /></div>)}
      </div>
    </section>
  )
}

export default function HomePage() {
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  const featured = useAsync(() => catalogueApi.books({ featured: true, pageSize: 12 }), [])
  const recent = useAsync(() => catalogueApi.books({ pageSize: 12 }), [])
  const languages = useAsync(() => catalogueApi.languages(), [])

  const hero = featured.data?.items[0] ?? recent.data?.items[0]
  const search = (e: React.FormEvent) => {
    e.preventDefault()
    navigate(`/browse${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''}`)
  }

  return (
    <div>
      <section className="relative bg-[#f4efe6] overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-1 bg-brown-dark" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 md:py-28 grid lg:grid-cols-[minmax(0,1fr)_220px] gap-12 items-center">
          <div className="text-center lg:text-left">
            <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="inline-flex items-center gap-2 bg-white border border-brown-border rounded-full px-4 py-1.5 mb-7 text-sm text-brown-rich">
              <span className="h-1.5 w-1.5 rounded-full bg-brown-terracotta" /> South Africa's indigenous digital library
            </motion.p>
            <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="font-display font-bold text-brown-dark text-4xl sm:text-5xl md:text-6xl leading-tight mb-5 text-balance">
              Stories rooted in us.
            </motion.h1>
            <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="text-charcoal-500 text-lg md:text-xl mb-9 max-w-2xl mx-auto lg:mx-0">
              Read African literature in South Africa's languages — buy individual titles, or read the full collection through your library.
            </motion.p>
            <motion.form initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} onSubmit={search} className="flex max-w-xl mx-auto lg:mx-0 rounded-xl bg-white border border-brown-border shadow-sm overflow-hidden" role="search">
              <label htmlFor="hero-search" className="sr-only">Search books</label>
              <input id="hero-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by title, author or ISBN" className="flex-1 px-4 py-3.5 text-sm focus:outline-none" />
              <button type="submit" className="bg-brown-dark text-white px-5 inline-flex items-center gap-2 text-sm font-semibold hover:bg-brown-rich"><Search size={16} /> Search</button>
            </motion.form>
            <div className="mt-8 flex flex-wrap gap-3 justify-center lg:justify-start">
              <Link to="/browse" className="btn-primary text-sm">Browse the catalogue</Link>
              <Link to="/libraries" className="btn-secondary text-sm">For libraries</Link>
            </div>
          </div>
          {hero && (
            <Link to={`/books/${hero.id}`} className="hidden lg:block group">
              <div className="overflow-hidden rounded-md border border-brown-border shadow-xl transition-transform group-hover:-translate-y-1">
                <BookCover title={hero.title} author={hero.authorName} coverUrl={hero.coverUrl} />
              </div>
              <p className="mt-3 text-sm font-semibold text-brown-dark line-clamp-2">{hero.title}</p>
              <p className="text-xs text-charcoal-500">{hero.authorName}</p>
            </Link>
          )}
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
        {featured.error && recent.error ? (
          <ErrorState error={recent.error} onRetry={() => { featured.reload(); recent.reload() }} />
        ) : (
          <>
            <Row title="Featured" books={featured.data?.items ?? []} to="/browse?featured=1" />
            <Row title="Recently added" books={recent.data?.items ?? []} to="/browse" />
            {!featured.loading && !recent.loading && (recent.data?.items.length ?? 0) === 0 && (
              <p className="text-center text-charcoal-500">The catalogue is being prepared. Please check back soon.</p>
            )}
          </>
        )}

        {(languages.data?.length ?? 0) > 0 && (
          <section>
            <h2 className="font-display text-2xl text-brown-dark mb-4">Read in your language</h2>
            <div className="flex flex-wrap gap-2">
              {languages.data!.map((l) => (
                <Link key={l.id} to={`/browse?language=${l.id}`} className="rounded-full border border-brown-border bg-brown-warm px-4 py-2 text-sm text-brown-dark hover:bg-brown-ivory">
                  {l.name} <span className="text-charcoal-400">· {l.bookCount}</span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>

      <section className="py-20 border-t border-brown-border/50 bg-white">
        <div className="max-w-3xl mx-auto px-4 text-center">
          <div className="w-12 h-1 bg-brown-terracotta mx-auto mb-6" />
          <h2 className="text-brown-dark font-display font-bold text-3xl md:text-4xl mb-4">Start reading with Amagoso</h2>
          <p className="text-charcoal-500 text-lg mb-8">Explore the catalogue freely. Create an account to buy books, or ask your library for access.</p>
          <div className="flex flex-wrap gap-4 justify-center">
            <Link to="/register" className="btn-primary">Create an account</Link>
            <Link to="/pricing" className="btn-secondary">See how access works</Link>
          </div>
        </div>
      </section>
    </div>
  )
}

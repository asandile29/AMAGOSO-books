import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Search } from 'lucide-react'
import { useBooksStore } from '../../store/booksStore'

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.15, duration: 0.6, ease: 'easeOut' } }),
}

export default function HeroSection() {
  const [query, setQuery] = useState('')
  const { setSearchQuery, featuredBooks, books } = useBooksStore()
  const navigate = useNavigate()
  const heroBook = featuredBooks[0] || books[0]

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setSearchQuery(query)
    navigate(`/browse?q=${encodeURIComponent(query)}`)
  }

  return (
    <section className="relative min-h-[92vh] bg-white flex items-center overflow-hidden pt-10">
      {/* Background pattern */}
      <div className="absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 42px, rgba(59,36,24,0.14) 42px, rgba(59,36,24,0.14) 43px), repeating-linear-gradient(90deg, transparent, transparent 42px, rgba(59,36,24,0.1) 42px, rgba(59,36,24,0.1) 43px)',
        }}
      />

      {/* Gradient orbs */}
      <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-brown-terracotta/8 rounded-full blur-3xl" />
      <div className="absolute bottom-1/4 left-1/4 w-64 h-64 bg-brown-dark/5 rounded-full blur-3xl" />

      {/* Gold accent bar */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-brown-dark" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 w-full">
        <div className="grid lg:grid-cols-[280px_1fr] gap-10 items-center">
          {heroBook && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-[280px] mx-auto lg:mx-0"
            >
              <Link to={`/books/${heroBook.id}`} className="block rounded-2xl overflow-hidden shadow-2xl border border-brown-border bg-white">
                <div className="aspect-[2/3] relative" style={{ backgroundColor: heroBook.coverColor }}>
                  <div className="absolute inset-0 bg-gradient-to-b from-transparent to-charcoal/20" />
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                    <p className="text-brown-warm/80 text-xs font-sans tracking-[0.2em] uppercase mb-3">Featured Book</p>
                    <h3 className="text-brown-warm font-display text-xl leading-tight mb-3">{heroBook.title}</h3>
                    <p className="text-brown-warm/80 text-sm font-sans">By {heroBook.author}</p>
                  </div>
                </div>
              </Link>
            </motion.div>
          )}

          <div className="max-w-3xl mx-auto text-center lg:text-left lg:mx-0">
          {/* Badge */}
          <motion.div
            custom={0} variants={fadeUp} initial="hidden" animate="show"
            className="inline-flex items-center gap-2 bg-white border border-brown-border rounded-full px-4 py-1.5 mb-8 shadow-sm"
          >
            <div className="w-1.5 h-1.5 rounded-full bg-brown-terracotta" />
            <span className="text-brown-rich text-sm font-sans font-medium">South Africa's Indigenous Digital Library</span>
          </motion.div>

          {/* Headline */}
          <motion.h1
            custom={1} variants={fadeUp} initial="hidden" animate="show"
            className="font-display font-bold text-brown-dark text-4xl sm:text-5xl md:text-6xl leading-tight mb-5 text-balance"
          >
            Stories Rooted in Us.
          </motion.h1>

          {/* Subheadline */}
          <motion.p
            custom={2} variants={fadeUp} initial="hidden" animate="show"
            className="font-body text-charcoal-500 text-lg md:text-xl mb-10 max-w-2xl mx-auto lg:mx-0 leading-relaxed"
          >
            Discover South African literature in one digital library. Explore stories, poetry, fiction and more from across South Africa.
          </motion.p>

          {/* Search */}
          <motion.form
            custom={3} variants={fadeUp} initial="hidden" animate="show"
            onSubmit={handleSearch}
            className="flex gap-0 max-w-xl mx-auto mb-8 shadow-2xl"
          >
            <div className="flex-1 relative">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-charcoal-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search books, languages and genres..."
                className="w-full pl-11 pr-4 py-4 bg-white text-charcoal border border-brown-border rounded-l-xl font-sans text-base focus:outline-none focus:ring-2 focus:ring-brown-terracotta focus:ring-inset"
              />
            </div>
            <button type="submit" className="bg-brown-dark hover:bg-brown-rich text-white font-sans font-semibold px-6 py-4 rounded-r-xl transition-colors whitespace-nowrap">
              Search
            </button>
          </motion.form>

          {/* CTAs */}
          <motion.div
            custom={4} variants={fadeUp} initial="hidden" animate="show"
            className="flex flex-wrap gap-3 justify-center lg:justify-start"
          >
            <Link to="/browse" className="btn-primary text-sm">Explore Books</Link>
            <Link to="/register" className="btn-secondary text-sm">Get Access</Link>
          </motion.div>
          </div>
        </div>

        {/* Stats strip */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8, duration: 0.5 }}
          className="mt-20 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto"
        >
          {[
            { val: '2,400+', label: 'Books' },
            { val: '47', label: 'Partner Libraries' },
            { val: '11', label: 'Languages' },
            { val: '18,500+', label: 'Readers' },
          ].map((s) => (
            <div key={s.label} className="text-center py-3 px-4 bg-white rounded-xl border border-brown-border shadow-sm">
              <div className="text-brown-terracotta font-display font-bold text-xl">{s.val}</div>
              <div className="text-charcoal-500 text-xs font-sans mt-0.5">{s.label}</div>
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  )
}

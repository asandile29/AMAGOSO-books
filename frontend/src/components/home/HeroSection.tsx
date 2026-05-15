import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Search, ChevronRight } from 'lucide-react'
import { useBooksStore } from '../../store/booksStore'

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.15, duration: 0.6, ease: 'easeOut' } }),
}

export default function HeroSection() {
  const [query, setQuery] = useState('')
  const { setSearchQuery } = useBooksStore()
  const navigate = useNavigate()

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setSearchQuery(query)
    navigate(`/browse?q=${encodeURIComponent(query)}`)
  }

  return (
    <section className="relative min-h-[92vh] bg-charcoal flex items-center overflow-hidden">
      {/* Background pattern */}
      <div className="absolute inset-0 opacity-5"
        style={{
          backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 40px, rgba(212,175,55,0.3) 40px, rgba(212,175,55,0.3) 41px), repeating-linear-gradient(90deg, transparent, transparent 40px, rgba(212,175,55,0.3) 40px, rgba(212,175,55,0.3) 41px)',
        }}
      />

      {/* Gradient orbs */}
      <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-gold/5 rounded-full blur-3xl" />
      <div className="absolute bottom-1/4 left-1/4 w-64 h-64 bg-gold/3 rounded-full blur-3xl" />

      {/* Gold accent bar */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-gold" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 w-full">
        <div className="max-w-3xl mx-auto text-center">
          {/* Badge */}
          <motion.div
            custom={0} variants={fadeUp} initial="hidden" animate="show"
            className="inline-flex items-center gap-2 bg-gold/10 border border-gold/30 rounded-full px-4 py-1.5 mb-8"
          >
            <div className="w-1.5 h-1.5 rounded-full bg-gold" />
            <span className="text-gold text-sm font-sans font-medium">South Africa's Indigenous Digital Library</span>
          </motion.div>

          {/* Headline */}
          <motion.h1
            custom={1} variants={fadeUp} initial="hidden" animate="show"
            className="font-display font-bold text-white text-4xl sm:text-5xl md:text-6xl leading-tight mb-5 text-balance"
          >
            Rooted in Knowledge.{' '}
            <span className="text-gold">Growing</span>{' '}
            Africa's Stories.
          </motion.h1>

          {/* Subheadline */}
          <motion.p
            custom={2} variants={fadeUp} initial="hidden" animate="show"
            className="font-body text-charcoal-300 text-lg md:text-xl mb-10 max-w-2xl mx-auto leading-relaxed"
          >
            AMAGOSO HOLDINGS is a Durban-based digital platform preserving African indigenous literature in all 11 official South African languages — partnering with libraries, schools, and municipalities.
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
                placeholder="Search books, authors, languages..."
                className="w-full pl-11 pr-4 py-4 bg-white text-charcoal border-0 rounded-l-xl font-sans text-base focus:outline-none focus:ring-2 focus:ring-gold focus:ring-inset"
              />
            </div>
            <button type="submit" className="bg-gold hover:bg-gold-600 text-charcoal font-sans font-semibold px-6 py-4 rounded-r-xl transition-colors whitespace-nowrap">
              Search
            </button>
          </motion.form>

          {/* CTAs */}
          <motion.div
            custom={4} variants={fadeUp} initial="hidden" animate="show"
            className="flex flex-wrap gap-3 justify-center"
          >
            <a href="mailto:andisomagoso@gmail.com?subject=Library Partnership Demo Request"
              className="btn-primary flex items-center gap-2 text-sm">
              Request Library Demo <ChevronRight size={16} />
            </a>
            <a href="/authors" className="btn-secondary flex items-center gap-2 text-sm">
              For Authors
            </a>
            <a href="mailto:andisomagoso@gmail.com?subject=Platform Waitlist"
              className="text-charcoal-300 hover:text-gold border border-white/20 hover:border-gold/50 font-sans font-medium px-5 py-2.5 rounded-lg text-sm transition-all">
              Join Waitlist
            </a>
          </motion.div>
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
            <div key={s.label} className="text-center py-3 px-4 bg-white/5 rounded-xl border border-white/10">
              <div className="text-gold font-display font-bold text-xl">{s.val}</div>
              <div className="text-charcoal-400 text-xs font-sans mt-0.5">{s.label}</div>
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  )
}

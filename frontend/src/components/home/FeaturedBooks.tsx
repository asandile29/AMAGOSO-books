import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react'
import { useBooksStore } from '../../store/booksStore'
import BookCard from '../books/BookCard'

export default function FeaturedBooks() {
  const { featuredBooks } = useBooksStore()
  const scrollRef = useRef<HTMLDivElement>(null)

  const scroll = (dir: 'left' | 'right') => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({ left: dir === 'left' ? -300 : 300, behavior: 'smooth' })
    }
  }

  return (
    <section className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between mb-10">
          <div>
            <motion.p
              initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }}
              className="text-brown-terracotta font-sans font-semibold text-sm tracking-widest uppercase mb-2"
            >
              Editorial Selection
            </motion.p>
            <motion.h2
              initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
              className="section-title text-left mb-0"
            >
              Featured Works
            </motion.h2>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => scroll('left')} className="w-9 h-9 rounded-full border border-brown-border hover:border-brown-dark hover:bg-brown-dark hover:text-white flex items-center justify-center transition-all text-charcoal-500 bg-white">
              <ChevronLeft size={18} />
            </button>
            <button onClick={() => scroll('right')} className="w-9 h-9 rounded-full border border-brown-border hover:border-brown-dark hover:bg-brown-dark hover:text-white flex items-center justify-center transition-all text-charcoal-500 bg-white">
              <ChevronRight size={18} />
            </button>
            <Link to="/browse" className="hidden md:flex items-center gap-1.5 text-brown-rich text-sm font-sans font-semibold hover:underline">
              View all <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        <div ref={scrollRef} className="flex gap-5 overflow-x-auto scrollbar-hide pb-2">
          {featuredBooks.map((book, i) => (
            <div key={book.id} className="flex-shrink-0 w-52">
              <BookCard book={book} index={i} />
            </div>
          ))}
        </div>

        <div className="mt-8 text-center md:hidden">
          <Link to="/browse" className="btn-primary inline-flex items-center gap-2 text-sm">
            Browse All Books <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </section>
  )
}

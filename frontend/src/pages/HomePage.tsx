import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import HeroSection from '../components/home/HeroSection'
import BookCard from '../components/books/BookCard'
import { useBooksStore } from '../store/booksStore'
import type { Book } from '../types'

function Row({ title, books }: { title: string; books: Book[] }) {
  return (
    <section>
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display text-2xl text-brown-dark">{title}</h2>
        <Link to="/browse" className="text-sm font-sans text-brown-rich hover:text-brown-dark">View all</Link>
      </div>
      <div className="flex gap-4 overflow-x-auto pb-3 scrollbar-hide">
        {books.map((book, i) => (
          <div key={book.id} className="min-w-[170px] max-w-[170px]">
            <BookCard book={book} index={i} />
          </div>
        ))}
      </div>
    </section>
  )
}

export default function HomePage() {
  const { books, featuredBooks } = useBooksStore()
  const newOnAmagoso = [...books].sort((a, b) => b.publicationYear - a.publicationYear).slice(0, 10)
  const popularBooks = [...books].sort((a, b) => b.ratingCount - a.ratingCount).slice(0, 10)
  const storiesRow = books.filter((b) => b.tags.some((t) => ['history', 'tradition', 'heritage'].includes(t.toLowerCase()))).slice(0, 10)
  const poetryRow = books.filter((b) => b.genre === 'Poetry').slice(0, 10)
  const fictionRow = books.filter((b) => b.genre === 'Fiction').slice(0, 10)
  const childrenRow = books.filter((b) => b.genre === 'Children' || b.tags.some((t) => t.toLowerCase().includes('children'))).slice(0, 10)

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
      <HeroSection />

      <div className="bg-white py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <Row title="Featured Books" books={featuredBooks.slice(0, 10)} />
          <Row title="New on Amagoso" books={newOnAmagoso} />
          <Row title="Popular Books" books={popularBooks} />
          <Row title="South African Stories" books={storiesRow} />
          <Row title="Poetry" books={poetryRow} />
          <Row title="Fiction" books={fictionRow} />
          <Row title="Children's Literature" books={childrenRow.length > 0 ? childrenRow : newOnAmagoso.slice(0, 8)} />
        </div>
      </div>

      {/* CTA Section */}
      <section className="py-20 bg-white border-t border-brown-border">
        <div className="max-w-3xl mx-auto px-4 text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
            <div className="w-12 h-1 bg-brown-terracotta mx-auto mb-6" />
            <h2 className="text-brown-dark font-display font-bold text-3xl md:text-4xl mb-4">
              Start Reading with Amagoso
            </h2>
            <p className="text-charcoal-500 font-body text-lg mb-8">
              Explore the full catalogue freely. Create an account when you are ready to access protected reading features.
            </p>
            <div className="flex flex-wrap gap-4 justify-center">
              <Link to="/register" className="btn-primary text-base">Get Access</Link>
              <Link to="/libraries" className="btn-secondary text-base">For Libraries</Link>
            </div>
          </motion.div>
        </div>
      </section>
    </motion.div>
  )
}

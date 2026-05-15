import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Star, BookOpen, Calendar } from 'lucide-react'
import type { Book } from '../../types'

interface BookCardProps {
  book: Book
  index?: number
}

const COVER_PATTERNS: Record<string, string> = {
  geometric: 'repeating-linear-gradient(45deg, rgba(255,255,255,0.05) 0px, rgba(255,255,255,0.05) 2px, transparent 2px, transparent 12px)',
  waves: 'repeating-linear-gradient(135deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 10px)',
  dots: 'radial-gradient(circle, rgba(255,255,255,0.12) 1px, transparent 1px)',
  diamonds: 'repeating-linear-gradient(60deg, rgba(255,255,255,0.05) 0px, rgba(255,255,255,0.05) 1px, transparent 1px, transparent 8px)',
}

function BookCover({ book }: { book: Book }) {
  const pattern = COVER_PATTERNS[book.coverPattern] || COVER_PATTERNS.geometric
  return (
    <div
      className="relative w-full aspect-[2/3] rounded-t-lg overflow-hidden"
      style={{ backgroundColor: book.coverColor }}
    >
      <div className="absolute inset-0" style={{ backgroundImage: pattern, backgroundSize: '20px 20px' }} />
      <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
        <div className="w-8 h-px bg-gold/60 mb-3" />
        <h3 className="text-white font-display font-bold text-sm leading-snug mb-2 line-clamp-3">
          {book.title}
        </h3>
        <div className="w-8 h-px bg-gold/60 mt-1 mb-3" />
        <p className="text-white/70 text-xs font-sans">{book.author}</p>
      </div>
      <div className="absolute bottom-0 left-0 right-0 h-1 bg-gold/40" />
      <div className="absolute top-2 right-2">
        <span className="bg-charcoal/60 text-gold text-xs px-2 py-0.5 rounded-full font-sans font-semibold backdrop-blur-sm">
          {book.language}
        </span>
      </div>
    </div>
  )
}

export default function BookCard({ book, index = 0 }: BookCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.4 }}
      whileHover={{ y: -4 }}
      className="card group cursor-pointer"
    >
      <Link to={`/books/${book.id}`} className="block">
        <BookCover book={book} />
        <div className="p-4">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h3 className="font-display font-semibold text-charcoal text-sm leading-snug line-clamp-2 group-hover:text-gold-700 transition-colors">
              {book.title}
            </h3>
          </div>
          <p className="text-charcoal-400 text-xs font-sans mb-2">{book.author}</p>

          <div className="flex items-center gap-3 text-xs text-charcoal-400 font-sans mb-3">
            <span className="flex items-center gap-1">
              <Star size={11} className="text-gold fill-gold" />
              {book.rating.toFixed(1)}
            </span>
            <span className="flex items-center gap-1">
              <BookOpen size={11} />
              {book.pages}p
            </span>
            <span className="flex items-center gap-1">
              <Calendar size={11} />
              {book.publicationYear}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="bg-charcoal-50 text-charcoal-500 text-xs px-2 py-0.5 rounded-full font-sans">
              {book.genre}
            </span>
            <span className="text-gold text-xs font-semibold font-sans group-hover:underline">
              Preview →
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  )
}

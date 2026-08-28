import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Eye } from 'lucide-react'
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
      className="relative w-full aspect-[2/3] rounded-t-2xl overflow-hidden"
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
      <div className="absolute bottom-0 left-0 right-0 h-1 bg-brown-dark/30" />
      <div className="absolute top-2 right-2">
        <span className="bg-white/85 text-brown-dark text-xs px-2 py-0.5 rounded-full font-sans font-semibold backdrop-blur-sm border border-brown-border">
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
      className="group"
    >
      <Link to={`/books/${book.id}`} className="block" aria-label={`View ${book.title}`}>
        <motion.div whileHover={{ scale: 1.03 }} transition={{ duration: 0.25, ease: 'easeOut' }} className="relative rounded-2xl overflow-hidden shadow-sm border border-brown-border bg-white">
          <BookCover book={book} />
          <div className="absolute inset-0 bg-white/88 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col items-center justify-center text-center p-3">
            <h3 className="font-display font-semibold text-brown-dark text-sm leading-snug line-clamp-2 mb-1">{book.title}</h3>
            <p className="text-charcoal-500 text-xs font-sans mb-1.5">By {book.author}</p>
            <p className="text-gold text-xs font-sans mb-3">{book.language}</p>
            <span className="inline-flex items-center gap-1.5 bg-brown-dark text-white text-xs font-semibold px-3 py-1 rounded-full shadow-sm">
              <Eye size={12} /> View Book
            </span>
          </div>
        </motion.div>

        <div className="pt-3 pb-1">
          <h3 className="font-display font-semibold text-charcoal text-sm leading-snug line-clamp-2">
            {book.title}
          </h3>
          <p className="text-charcoal-500 text-xs font-sans mt-0.5">By {book.author}</p>
          <p className="text-brown-rich text-xs font-sans mt-1">{book.language}</p>
        </div>
      </Link>
    </motion.div>
  )
}

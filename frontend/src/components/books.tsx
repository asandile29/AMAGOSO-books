import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { BookOpen } from 'lucide-react'
import type { BookSummary } from '@/lib/types'
import { money } from '@/lib/format'

const PALETTE = ['#5A3825', '#392510', '#9A5A3A', '#6A4F31', '#4B3823', '#8C6A42']
const colorFor = (seed: string) => PALETTE[seed.split('').reduce((s, c) => s + c.charCodeAt(0), 0) % PALETTE.length]

/** Cover image, or a typographic placeholder in the brand palette when none is uploaded. */
export function BookCover({ title, author, coverUrl, className = '' }: { title: string; author?: string | null; coverUrl?: string | null; className?: string }) {
  if (coverUrl) {
    return <img src={coverUrl} alt={`Cover of ${title}`} loading="lazy" className={`aspect-[2/3] w-full object-cover bg-brown-ivory ${className}`} />
  }
  return (
    <div className={`aspect-[2/3] w-full flex flex-col justify-between p-3 text-left ${className}`} style={{ backgroundColor: colorFor(title) }} role="img" aria-label={`Cover of ${title}`}>
      <span className="h-0.5 w-8 bg-gold-200/80" />
      <div>
        <p className="font-display text-white text-sm leading-snug line-clamp-4">{title}</p>
        {author && <p className="mt-1 text-[11px] text-gold-100/90 line-clamp-1">{author}</p>}
      </div>
    </div>
  )
}

export function BookCard({ book, index = 0, badge }: { book: BookSummary; index?: number; badge?: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 12) * 0.03, duration: 0.3 }}>
      <Link to={`/books/${book.id}`} className="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-gold rounded-xl" aria-label={`${book.title} by ${book.authorName ?? 'unknown author'}`}>
        <div className="relative overflow-hidden rounded-xl border border-brown-border/60 shadow-sm transition-transform duration-300 group-hover:-translate-y-1 group-hover:shadow-lg">
          <BookCover title={book.title} author={book.authorName} coverUrl={book.coverUrl} />
          {(badge || book.isNew) && (
            <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-brown-dark border border-brown-border">{badge ?? 'New'}</span>
          )}
        </div>
        <div className="pt-2.5">
          <h3 className="font-display text-sm text-brown-dark leading-snug line-clamp-2">{book.title}</h3>
          <p className="text-xs text-charcoal-500 mt-0.5 line-clamp-1">{book.authorName ?? 'Unknown author'}</p>
          <div className="mt-1 flex items-center justify-between text-xs">
            <span className="text-brown-rich">{book.language ?? ''}</span>
            {book.price ? <span className="font-semibold text-charcoal-700">{money(book.price, book.currency)}</span> : null}
          </div>
        </div>
      </Link>
    </motion.div>
  )
}

export function BookGrid({ books, badgeFor }: { books: BookSummary[]; badgeFor?: (b: BookSummary) => string | undefined }) {
  return (
    <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      {books.map((b, i) => <BookCard key={b.id} book={b} index={i} badge={badgeFor?.(b)} />)}
    </div>
  )
}

export function ProgressBar({ value }: { value: number }) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className="h-1.5 w-full rounded-full bg-brown-ivory border border-brown-border/40" role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-gold-500" style={{ width: `${v}%` }} />
    </div>
  )
}

export const ReadIcon = BookOpen

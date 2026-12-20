import { Link } from 'react-router-dom'
import { BookOpen } from 'lucide-react'
import type { BookSummary } from '@/lib/types'
import { money } from '@/lib/format'

const PALETTE = ['#7A3E12', '#2F5A2E', '#B4562A', '#1E6B63', '#5B2C7A', '#8E2B2B']
const colorFor = (seed: string) => PALETTE[seed.split('').reduce((s, c) => s + c.charCodeAt(0), 0) % PALETTE.length]

/** Cover image, or a typographic placeholder in the brand palette when none is uploaded. */
export function BookCover({ title, author, coverUrl, className = '' }: { title: string; author?: string | null; coverUrl?: string | null; className?: string }) {
  if (coverUrl) {
    return <img src={coverUrl} alt={`Cover of ${title}`} loading="lazy" className={`aspect-[2/3] w-full object-cover bg-brown-ivory ${className}`} />
  }
  return (
    <div className={`aspect-[2/3] w-full flex flex-col justify-between p-3 text-left ${className}`} style={{ backgroundColor: colorFor(title) }} role="img" aria-label={`Cover of ${title}`}>
      <span className="h-px w-8 bg-gold/80" />
      <div>
        <p className="font-display text-white text-base leading-snug line-clamp-4">{title}</p>
        {author && <p className="mt-1 text-[11px] text-white/75 line-clamp-1">{author}</p>}
      </div>
    </div>
  )
}

export function BookCard({ book, index = 0, badge }: { book: BookSummary; index?: number; badge?: string }) {
  // CSS entrance (not Framer Motion): it always completes, and index.css disables it under reduced motion.
  return (
    <div className="animate-slide-up" style={{ animationDelay: `${Math.min(index, 12) * 30}ms`, animationFillMode: 'both' }}>
      <Link to={`/books/${book.id}`} className="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-gold rounded-lg" aria-label={`${book.title} by ${book.authorName ?? 'unknown author'}`}>
        <div className="relative overflow-hidden rounded-lg shadow-book ring-1 ring-black/5 transition-all duration-300 group-hover:-translate-y-1.5 group-hover:shadow-lift">
          <BookCover title={book.title} author={book.authorName} coverUrl={book.coverUrl} />
          {(badge || book.isNew) && (
            <span className="absolute left-2 top-2 rounded-full bg-gold px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-charcoal">{badge ?? 'New'}</span>
          )}
          {book.language && <span className="absolute right-2 top-2 rounded-full bg-charcoal/70 px-2.5 py-0.5 text-[11px] font-semibold text-gold backdrop-blur-sm">{book.language}</span>}
        </div>
        <div className="pt-3">
          <h3 className="font-display font-semibold text-[1.02rem] text-charcoal leading-snug line-clamp-2 group-hover:text-gold-700 transition-colors">{book.title}</h3>
          <p className="text-xs text-charcoal-500 mt-0.5 line-clamp-1">{book.authorName ?? 'Unknown author'}</p>
          <div className="mt-1 flex items-center justify-between text-xs">
            <span className="text-charcoal-400">{book.genre ?? ''}</span>
            {book.price ? <span className="font-semibold text-charcoal-700">{money(book.price, book.currency)}</span> : null}
          </div>
        </div>
      </Link>
    </div>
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
    <div className="h-1.5 w-full rounded-full bg-cream" role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-gold" style={{ width: `${v}%` }} />
    </div>
  )
}

export const ReadIcon = BookOpen

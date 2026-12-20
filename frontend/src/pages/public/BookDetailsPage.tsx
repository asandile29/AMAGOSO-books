import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, BookOpen, CheckCircle2, Library, ShoppingBag } from 'lucide-react'
import { catalogueApi, paymentsApi, toApiError } from '@/lib/api'
import { useAsync } from '@/lib/useAsync'
import { goToCheckout } from '@/lib/checkout'
import { money } from '@/lib/format'
import { useAuth } from '@/store/auth'
import { BookCover } from '@/components/books'
import { Button, ErrorState, FormError, Spinner } from '@/components/ui'

export default function BookDetailsPage() {
  const { id = '' } = useParams()
  const { status } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  // Re-fetch when sign-in state changes so the access block reflects the current user.
  const book = useAsync(() => catalogueApi.book(id), [id, status])
  const [buying, setBuying] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (book.loading && !book.data) return <Spinner label="Loading book" />
  if (book.error) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <ErrorState error={book.error.status === 404 ? 'This book is not available.' : book.error} onRetry={book.error.status === 404 ? undefined : book.reload} />
        <div className="text-center mt-6"><Link to="/browse" className="text-brown-rich underline text-sm">Back to the catalogue</Link></div>
      </div>
    )
  }
  const b = book.data!
  const access = b.access
  const signedIn = status === 'signedIn'

  const buy = async () => {
    if (!signedIn) { navigate(`/login?next=${encodeURIComponent(location.pathname)}`); return }
    setBuying(true)
    setError(null)
    try {
      goToCheckout(await paymentsApi.buyBook(b.id))
    } catch (e) {
      setError(toApiError(e).message)
      setBuying(false)
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Link to="/browse" className="inline-flex items-center gap-1.5 text-sm text-charcoal-500 hover:text-brown-dark mb-6"><ArrowLeft size={15} /> Back to catalogue</Link>
      <div className="grid gap-10 md:grid-cols-[260px_minmax(0,1fr)]">
        <div className="max-w-[260px] mx-auto md:mx-0 w-full">
          <div className="overflow-hidden rounded-xl border border-brown-border shadow-lg"><BookCover title={b.title} author={b.authorName} coverUrl={b.coverUrl} /></div>
        </div>
        <div>
          <div className="flex flex-wrap gap-2 mb-3">
            {b.language && <Link to={`/browse?language=${b.languageId}`} className="rounded-full bg-brown-ivory border border-brown-border px-3 py-1 text-xs text-brown-dark">{b.language}</Link>}
            {b.genre && <Link to={`/browse?genre=${b.genreId}`} className="rounded-full bg-brown-ivory border border-brown-border px-3 py-1 text-xs text-brown-dark">{b.genre}</Link>}
          </div>
          <h1 className="font-display text-3xl md:text-4xl text-brown-dark leading-tight">{b.title}</h1>
          <p className="mt-2 text-lg text-charcoal-600">{b.authorName ?? 'Unknown author'}</p>

          <div className="mt-6 rounded-2xl border border-brown-border/60 bg-brown-warm p-5">
            {access?.canRead ? (
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
                <p className="flex items-center gap-2 text-sm text-emerald-800">
                  <CheckCircle2 size={18} />
                  {access.via === 'library' ? 'Included with your library membership' : access.via === 'staff' ? 'Staff preview' : 'In your library'}
                </p>
                <Button onClick={() => navigate(`/read/${b.id}`)}><BookOpen size={16} /> Read now</Button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
                  <div>
                    {b.price ? <p className="font-display text-2xl text-brown-dark">{money(b.price, b.currency)}</p> : <p className="text-sm text-charcoal-600">{b.libraryEligible ? 'Available through library subscriptions' : 'Not currently available'}</p>}
                    <p className="text-xs text-charcoal-500 mt-1">{b.price ? 'One-off purchase · read online any time' : 'Not sold individually'}</p>
                  </div>
                  {b.price ? <Button onClick={buy} loading={buying}><ShoppingBag size={16} /> {signedIn ? 'Buy and read' : 'Sign in to buy'}</Button> : null}
                </div>
                <p className="flex items-start gap-2 text-xs text-charcoal-500"><Library size={14} className="mt-0.5 shrink-0" /> {b.libraryEligible ? 'Included for members of subscribed libraries.' : 'This title is not part of library subscriptions.'} <Link to="/libraries" className="underline">Learn more</Link></p>
                <FormError message={error} />
              </div>
            )}
          </div>

          {b.description && <div className="mt-8"><h2 className="font-display text-xl text-brown-dark mb-2">About this book</h2><p className="text-charcoal-700 leading-relaxed whitespace-pre-line">{b.description}</p></div>}

          <dl className="mt-8 grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
            {[['Publisher', b.publisher], ['Published', b.publicationYear], ['ISBN', b.isbn]].filter(([, v]) => v).map(([k, v]) => (
              <div key={String(k)}><dt className="text-charcoal-400 text-xs uppercase tracking-wide">{k}</dt><dd className="text-charcoal-700 mt-0.5">{v}</dd></div>
            ))}
          </dl>

          {b.collections.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2 text-sm">
              <span className="text-charcoal-400">Collections:</span>
              {b.collections.map((c) => <Link key={c.id} to={`/browse?collection=${c.id}`} className="text-brown-rich underline">{c.name}</Link>)}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

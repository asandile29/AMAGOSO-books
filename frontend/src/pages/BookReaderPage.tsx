import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import { ArrowLeft, Download, ExternalLink } from 'lucide-react'
import { useAuthStore, dashboardPathForRole } from '../store/authStore'
import { useBooksStore } from '../store/booksStore'

export default function BookReaderPage() {
  const { id } = useParams<{ id: string }>()
  const location = useLocation()
  const { user, isAuthenticated } = useAuthStore()
  const book = useBooksStore((state) => state.getBookById(id || ''))
  const libraryRoute = location.pathname.startsWith('/dashboard/library/')
  const pdfUrl = book?.fileUrl || `/book-pdfs/${id}.pdf`

  if (!isAuthenticated || !user) return <Navigate to="/login" replace />

  const expectedRole = libraryRoute ? 'library_user' : 'individual_reader'
  if (user.role !== expectedRole) {
    if (user.role === 'library_user' || user.role === 'individual_reader') {
      const roleRoot = dashboardPathForRole(user.role)
      return <Navigate to={`${roleRoot}/read/${id}`} replace />
    }
    return <Navigate to={dashboardPathForRole(user.role)} replace />
  }

  if (!book) {
    return (
      <main className="min-h-screen bg-brown-warm flex items-center justify-center px-5">
        <div className="text-center">
          <h1 className="font-display text-2xl text-brown-dark">Book not found</h1>
          <Link to={dashboardPathForRole(user.role)} className="btn-primary mt-5 inline-flex items-center gap-2 text-sm">
            <ArrowLeft size={16} /> Back to your library
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#eee9e0]">
      <header className="sticky top-0 z-20 border-b border-brown-border bg-white px-4 sm:px-6">
        <div className="mx-auto flex min-h-[76px] max-w-[1600px] items-center gap-4">
          <Link
            to={dashboardPathForRole(user.role)}
            aria-label="Back to your library"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-brown-dark hover:bg-[#f4efe6]"
          >
            <ArrowLeft size={20} />
          </Link>
          <img src="/AMBLogo.png" alt="Amagoso Books" className="hidden h-6 w-auto sm:block" />
          <div className="min-w-0 flex-1 border-l border-brown-border pl-4">
            <h1 className="truncate font-display text-base font-semibold text-brown-dark sm:text-lg">{book.title}</h1>
            <p className="truncate text-xs text-charcoal-500">{book.author} · Demo reading edition</p>
          </div>
          <a
            href={pdfUrl}
            download={`${book.id}.pdf`}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-brown-dark hover:bg-[#f4efe6] sm:w-auto sm:gap-2 sm:px-3"
            aria-label="Download demo reading edition"
            title="Download PDF"
          >
            <Download size={17} />
            <span className="hidden text-sm sm:inline">Download</span>
          </a>
          <a
            href={pdfUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-brown-dark hover:bg-[#f4efe6] sm:w-auto sm:gap-2 sm:px-3"
            aria-label="Open PDF in a new tab"
            title="Open PDF in a new tab"
          >
            <ExternalLink size={17} />
            <span className="hidden text-sm sm:inline">Open PDF</span>
          </a>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1600px] gap-5 p-3 sm:p-6 lg:grid-cols-[210px_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <div className="sticky top-24">
            <div className="overflow-hidden rounded-md border border-brown-border bg-white shadow-sm">
              <img
                src={book.coverImage ? encodeURI(book.coverImage) : `/book-covers/${book.id}.svg`}
                alt={`${book.title} book cover`}
                className="block aspect-[2/3] w-full object-cover"
              />
            </div>
            <p className="mt-4 text-xs leading-relaxed text-charcoal-500">
              This is a locally generated demo reading edition, not the full published manuscript.
            </p>
          </div>
        </aside>

        <section aria-label={`Reading ${book.title}`} className="overflow-hidden rounded-md border border-brown-border bg-white shadow-sm">
          <iframe
            src={`${pdfUrl}#toolbar=1&navpanes=0&view=FitH`}
            title={`${book.title} demo PDF reader`}
            className="h-[calc(100dvh-96px)] min-h-[70vh] w-full"
          />
        </section>
      </div>
    </main>
  )
}

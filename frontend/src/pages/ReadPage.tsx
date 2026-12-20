import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Bookmark as BookmarkIcon, BookMarked, ChevronLeft, ChevronRight, Minus, Plus, X } from 'lucide-react'
import * as pdfjs from 'pdfjs-dist'
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { meApi, readerApi, toApiError, type ApiError } from '@/lib/api'
import type { Bookmark, ReadSession } from '@/lib/types'
import { toast } from '@/store/toast'
import { Button, ErrorState, Field, Modal, Spinner, Textarea } from '@/components/ui'
import EpubReader from './EpubReader'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

const SAVE_DELAY_MS = 2000

export default function ReadPage() {
  const { bookId = '' } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()

  const [session, setSession] = useState<ReadSession | null>(null)
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null)
  const [error, setError] = useState<ApiError | Error | null>(null)
  const [page, setPage] = useState(1)
  const [pageInput, setPageInput] = useState('1')
  const [zoom, setZoom] = useState(1)
  const [rendering, setRendering] = useState(false)
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([])
  const [panel, setPanel] = useState(false)
  const [noteOpen, setNoteOpen] = useState(false)
  const [note, setNote] = useState('')
  const [savingMark, setSavingMark] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const renderTask = useRef<RenderTask | null>(null)
  const lastSave = useRef(Date.now())
  const saveTimer = useRef<ReturnType<typeof setTimeout>>()

  // 1) Ask the API for access (central access check) and a short-lived signed URL.
  useEffect(() => {
    let cancelled = false
    let loaded: PDFDocumentProxy | null = null
    setError(null)
    readerApi.open(bookId)
      .then(async (s) => {
        if (cancelled) return
        setSession(s)
        if (s.format === 'epub') return // rendered by EpubReader
        // Fetch the whole file once: the signed URL expires quickly, so no lazy range requests.
        const task = pdfjs.getDocument({ url: s.url, disableRange: true, disableStream: true, withCredentials: false })
        loaded = await task.promise
        if (cancelled) { void loaded.destroy(); return }
        const requested = Number(params.get('page')) || s.progress?.currentPage || 1
        setDoc(loaded)
        setPage(Math.min(Math.max(1, requested), loaded.numPages))
        lastSave.current = Date.now()
      })
      .catch((e) => { if (!cancelled) setError(e?.name === 'ApiError' || e?.isAxiosError ? toApiError(e) : new Error('The book file could not be loaded. Please try again.')) })
    meApi.bookmarks(bookId).then((b) => { if (!cancelled) setBookmarks(b) }).catch(() => {})
    return () => { cancelled = true; void loaded?.destroy() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId])

  // 2) Render the current page to a canvas, fitted to the container width.
  useEffect(() => {
    if (!doc || !canvasRef.current || !containerRef.current) return
    let cancelled = false
    setRendering(true)
    setPageInput(String(page))
    doc.getPage(page).then((p) => {
      if (cancelled || !canvasRef.current || !containerRef.current) return
      const base = p.getViewport({ scale: 1 })
      const width = Math.min(containerRef.current.clientWidth - 16, 900)
      const viewport = p.getViewport({ scale: (width / base.width) * zoom })
      const ratio = window.devicePixelRatio || 1
      const canvas = canvasRef.current
      canvas.width = Math.floor(viewport.width * ratio)
      canvas.height = Math.floor(viewport.height * ratio)
      canvas.style.width = `${Math.floor(viewport.width)}px`
      canvas.style.height = `${Math.floor(viewport.height)}px`
      const ctx = canvas.getContext('2d')!
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      renderTask.current?.cancel()
      renderTask.current = p.render({ canvasContext: ctx, viewport })
      return renderTask.current.promise
    }).catch(() => {}).finally(() => { if (!cancelled) setRendering(false) })
    return () => { cancelled = true }
  }, [doc, page, zoom])

  // 3) Save progress shortly after the page changes, and when leaving.
  const save = useCallback((current: number) => {
    if (!doc) return
    const seconds = Math.min(86400, Math.round((Date.now() - lastSave.current) / 1000))
    lastSave.current = Date.now()
    readerApi.saveProgress(bookId, { currentPage: current, totalPages: doc.numPages, secondsRead: seconds }).catch(() => {})
  }, [bookId, doc])

  useEffect(() => {
    if (!doc) return
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => save(page), SAVE_DELAY_MS)
    return () => clearTimeout(saveTimer.current)
  }, [page, doc, save])

  const pageRef = useRef(page)
  pageRef.current = page
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') save(pageRef.current) }
    document.addEventListener('visibilitychange', onHide)
    // Runs on leaving the reader (or when the document changes), not on every page turn.
    return () => { document.removeEventListener('visibilitychange', onHide); save(pageRef.current) }
  }, [save])

  // Keyboard navigation.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA') return
      if (e.key === 'ArrowRight') go(page + 1)
      if (e.key === 'ArrowLeft') go(page - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const go = (p: number) => { if (doc) setPage(Math.min(Math.max(1, p), doc.numPages)) }

  const addBookmark = async () => {
    setSavingMark(true)
    try {
      const b = await readerApi.addBookmark(bookId, { pageNumber: page, note: note.trim() || null })
      setBookmarks((prev) => [b, ...prev.filter((x) => x.pageNumber !== b.pageNumber)])
      setNoteOpen(false)
      setNote('')
      toast.success(`Page ${page} bookmarked.`)
    } catch (e) {
      toast.error(toApiError(e).message)
    } finally {
      setSavingMark(false)
    }
  }

  if (error) {
    const status = (error as ApiError).status
    return (
      <div className="min-h-screen bg-parchment grid place-items-center px-4">
        <div className="max-w-md w-full">
          <ErrorState error={status === 402 ? 'You need to buy this book or join a subscribed library to read it.' : status === 404 ? 'This book is not available.' : error} />
          <div className="mt-6 flex justify-center gap-3">
            {status === 402 && <Link to={`/books/${bookId}`} className="btn-primary text-sm">See buying options</Link>}
            <button onClick={() => navigate(-1)} className="btn-secondary text-sm">Go back</button>
          </div>
        </div>
      </div>
    )
  }

  if (session?.format === 'epub') return <EpubReader bookId={bookId} session={session} startPage={Number(params.get('page')) || undefined} />

  const marked = bookmarks.some((b) => b.pageNumber === page)

  return (
    <div className="min-h-screen bg-cream-deep flex flex-col" onContextMenu={(e) => e.preventDefault()}>
      <header className="sticky top-0 z-30 bg-brown-dark text-white">
        <div className="flex items-center gap-3 px-3 sm:px-5 h-14">
          <button onClick={() => navigate(-1)} className="p-2 rounded-lg hover:bg-white/10" aria-label="Back"><ArrowLeft size={18} /></button>
          <p className="flex-1 truncate font-display text-sm sm:text-base">{session?.title ?? 'Opening…'}</p>
          <button onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.2).toFixed(1)))} className="p-2 rounded-lg hover:bg-white/10" aria-label="Zoom out"><Minus size={16} /></button>
          <span className="text-xs w-10 text-center">{Math.round(zoom * 100)}%</span>
          <button onClick={() => setZoom((z) => Math.min(2.4, +(z + 0.2).toFixed(1)))} className="p-2 rounded-lg hover:bg-white/10" aria-label="Zoom in"><Plus size={16} /></button>
          <button onClick={() => (marked ? setPanel(true) : setNoteOpen(true))} disabled={!doc} className={`p-2 rounded-lg hover:bg-white/10 ${marked ? 'text-copper-300' : ''}`} aria-label={marked ? 'Page bookmarked' : 'Bookmark this page'}><BookmarkIcon size={18} fill={marked ? 'currentColor' : 'none'} /></button>
          <button onClick={() => setPanel(true)} className="p-2 rounded-lg hover:bg-white/10" aria-label="Show bookmarks"><BookMarked size={18} /></button>
        </div>
      </header>

      <div ref={containerRef} className="flex-1 flex justify-center px-2 py-6 overflow-auto">
        {!doc ? <Spinner label="Opening your book" /> : (
          <canvas ref={canvasRef} className={`bg-white shadow-xl transition-opacity ${rendering ? 'opacity-70' : 'opacity-100'}`} aria-label={`Page ${page} of ${doc.numPages}`} />
        )}
      </div>

      {doc && (
        <footer className="sticky bottom-0 z-30 bg-white/95 backdrop-blur border-t border-brown-border/60">
          <div className="flex items-center justify-center gap-3 h-14 px-3">
            <Button variant="secondary" size="sm" onClick={() => go(page - 1)} disabled={page <= 1} aria-label="Previous page"><ChevronLeft size={16} /></Button>
            <form onSubmit={(e) => { e.preventDefault(); go(Number(pageInput) || page) }} className="flex items-center gap-2 text-sm text-charcoal-600">
              <label htmlFor="page-input" className="sr-only">Page number</label>
              <input id="page-input" value={pageInput} onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ''))} onBlur={() => go(Number(pageInput) || page)} className="w-14 rounded-md border border-brown-border px-2 py-1 text-center" inputMode="numeric" />
              <span>of {doc.numPages}</span>
            </form>
            <Button variant="secondary" size="sm" onClick={() => go(page + 1)} disabled={page >= doc.numPages} aria-label="Next page"><ChevronRight size={16} /></Button>
          </div>
          <div className="h-1 bg-cream"><div className="h-full bg-copper-500 transition-all" style={{ width: `${(page / doc.numPages) * 100}%` }} /></div>
        </footer>
      )}

      {panel && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <div className="absolute inset-0 bg-black/30" onClick={() => setPanel(false)} aria-hidden />
          <aside className="relative w-80 max-w-[90vw] h-full bg-white shadow-2xl p-5 overflow-y-auto" aria-label="Bookmarks">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg text-brown-dark">Bookmarks</h2>
              <button onClick={() => setPanel(false)} aria-label="Close bookmarks" className="p-1 text-charcoal-400"><X size={18} /></button>
            </div>
            <Button size="sm" className="w-full mb-4" onClick={() => { setPanel(false); setNoteOpen(true) }} disabled={marked}>{marked ? `Page ${page} is bookmarked` : `Bookmark page ${page}`}</Button>
            {bookmarks.length === 0 ? <p className="text-sm text-charcoal-500">No bookmarks in this book yet.</p> : (
              <ul className="space-y-2">
                {[...bookmarks].sort((a, b) => (a.pageNumber ?? 0) - (b.pageNumber ?? 0)).map((b) => (
                  <li key={b.id}>
                    <button onClick={() => { go(b.pageNumber ?? 1); setPanel(false) }} className="w-full text-left rounded-lg border border-brown-border/60 p-3 hover:bg-brown-warm">
                      <p className="text-sm font-semibold text-brown-dark">Page {b.pageNumber}</p>
                      {b.note && <p className="text-xs text-charcoal-500 mt-0.5 line-clamp-2">{b.note}</p>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}

      <Modal open={noteOpen} onClose={() => setNoteOpen(false)} title={`Bookmark page ${page}`}
        footer={<><Button variant="ghost" onClick={() => setNoteOpen(false)}>Cancel</Button><Button loading={savingMark} onClick={addBookmark}>Save bookmark</Button></>}>
        <Field label="Note (optional)">{(id) => <Textarea id={id} rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
      </Modal>
    </div>
  )
}

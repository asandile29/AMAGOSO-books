import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Bookmark as BookmarkIcon, ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react'
import ePub, { type Book, type Rendition } from 'epubjs'
import { readerApi, toApiError } from '@/lib/api'
import type { ReadSession } from '@/lib/types'
import { toast } from '@/store/toast'
import { Button, ErrorState, Spinner } from '@/components/ui'

const SAVE_DELAY_MS = 2000

/**
 * EPUB reader. The short-lived signed URL is fetched once into memory; epub.js renders chapters in a
 * sandboxed iframe with scripts disabled (its default). Positions are stored as location numbers so
 * progress, resume and bookmarks share the same "page" model as the PDF reader.
 */
export default function EpubReader({ bookId, session, startPage }: { bookId: string; session: ReadSession; startPage?: number }) {
  const navigate = useNavigate()
  const viewer = useRef<HTMLDivElement>(null)
  const bookRef = useRef<Book | null>(null)
  const rendition = useRef<Rendition | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [location, setLocation] = useState(1)
  const [total, setTotal] = useState(0)
  const [fontSize, setFontSize] = useState(100)
  const lastSave = useRef(Date.now())
  const saveTimer = useRef<ReturnType<typeof setTimeout>>()

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(session.url)
        if (!res.ok) throw new Error('download')
        const data = await res.arrayBuffer()
        if (cancelled || !viewer.current) return
        const book = ePub(data)
        bookRef.current = book
        const r = book.renderTo(viewer.current, { width: '100%', height: '100%', flow: 'paginated', spread: 'none' })
        rendition.current = r
        r.themes.default({ body: { 'font-family': 'Georgia, "Iowan Old Style", serif', 'line-height': '1.65', color: '#2A170A' }, 'a': { color: '#8A4F24' } })
        await book.ready
        await book.locations.generate(1600)
        if (cancelled) return
        const count = book.locations.length()
        setTotal(count)
        const resume = startPage ?? session.progress?.currentPage ?? 1
        const cfi = resume > 1 ? book.locations.cfiFromLocation(Math.min(resume, count) - 1) : undefined
        await r.display(cfi || undefined)
        r.on('relocated', (loc: { start: { cfi: string } }) => {
          const idx = book.locations.locationFromCfi(loc.start.cfi) as unknown as number
          setLocation(Math.max(1, (Number(idx) || 0) + 1))
        })
        setReady(true)
      } catch {
        if (!cancelled) setError('The book file could not be loaded. Please try again.')
      }
    })()
    return () => { cancelled = true; rendition.current?.destroy(); bookRef.current?.destroy() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.url])

  useEffect(() => { rendition.current?.themes.fontSize(`${fontSize}%`) }, [fontSize])

  const save = useCallback((current: number) => {
    if (!total) return
    const seconds = Math.min(86400, Math.round((Date.now() - lastSave.current) / 1000))
    lastSave.current = Date.now()
    readerApi.saveProgress(bookId, { currentPage: current, totalPages: total, secondsRead: seconds }).catch(() => {})
  }, [bookId, total])

  useEffect(() => {
    if (!ready) return
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => save(location), SAVE_DELAY_MS)
    return () => clearTimeout(saveTimer.current)
  }, [location, ready, save])

  const locRef = useRef(location)
  locRef.current = location
  useEffect(() => () => save(locRef.current), [save])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') rendition.current?.next()
      if (e.key === 'ArrowLeft') rendition.current?.prev()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const bookmark = async () => {
    try {
      await readerApi.addBookmark(bookId, { pageNumber: location })
      toast.success('Position bookmarked.')
    } catch (e) { toast.error(toApiError(e).message) }
  }

  if (error) return <div className="min-h-screen grid place-items-center px-4 bg-parchment"><div className="max-w-md w-full"><ErrorState error={error} /></div></div>

  return (
    <div className="h-screen bg-parchment flex flex-col">
      <header className="z-30 bg-brown-dark text-white">
        <div className="flex items-center gap-3 px-3 sm:px-5 h-14">
          <button onClick={() => navigate(-1)} className="p-2 rounded-lg hover:bg-white/10" aria-label="Back"><ArrowLeft size={18} /></button>
          <p className="flex-1 truncate font-display text-base">{session.title}</p>
          <button onClick={() => setFontSize((f) => Math.max(70, f - 10))} className="p-2 rounded-lg hover:bg-white/10" aria-label="Smaller text"><Minus size={16} /></button>
          <span className="text-xs w-10 text-center">{fontSize}%</span>
          <button onClick={() => setFontSize((f) => Math.min(180, f + 10))} className="p-2 rounded-lg hover:bg-white/10" aria-label="Larger text"><Plus size={16} /></button>
          <button onClick={bookmark} disabled={!ready} className="p-2 rounded-lg hover:bg-white/10" aria-label="Bookmark this position"><BookmarkIcon size={18} /></button>
        </div>
      </header>
      <div className="relative flex-1 min-h-0 mx-auto w-full max-w-3xl px-4 py-6">
        {!ready && <div className="absolute inset-0 grid place-items-center"><Spinner label="Opening your book" /></div>}
        <div ref={viewer} className="h-full w-full bg-white shadow-lift rounded-sm" />
      </div>
      <footer className="border-t border-sand bg-white/95">
        <div className="flex items-center justify-center gap-4 h-14 px-3 text-sm text-charcoal-600">
          <Button variant="secondary" size="sm" onClick={() => rendition.current?.prev()} disabled={!ready} aria-label="Previous page"><ChevronLeft size={16} /></Button>
          <span>{total ? `${Math.round((location / total) * 100)}%` : '—'}</span>
          <Button variant="secondary" size="sm" onClick={() => rendition.current?.next()} disabled={!ready} aria-label="Next page"><ChevronRight size={16} /></Button>
        </div>
        <div className="h-1 bg-cream"><div className="h-full bg-copper-500 transition-all" style={{ width: `${total ? (location / total) * 100 : 0}%` }} /></div>
      </footer>
    </div>
  )
}

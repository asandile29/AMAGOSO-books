import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { genreImage, imageFallback } from '@/lib/imagery'
import { ArrowRight, BookOpen, Building2, Languages as LanguagesIcon, Pause, Play, Search, ShieldCheck, Sparkles, Users } from 'lucide-react'
import { catalogueApi } from '@/lib/api'
import { useAsync } from '@/lib/useAsync'
import { money } from '@/lib/format'
import { BookCard } from '@/components/books'
import { Diamond, Eyebrow, Reveal } from '@/components/brand'
import type { BookSummary } from '@/lib/types'

function Shelf({ eyebrow, title, books, to, loading }: { eyebrow: string; title: string; books: BookSummary[]; to: string; loading: boolean }) {
  if (!loading && books.length === 0) return null
  return (
    <Reveal as="section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="flex items-end justify-between gap-4 mb-7">
        <div>
          <Eyebrow>{eyebrow}</Eyebrow>
          <h2 className="mt-2 font-display text-display-md text-brown-dark">{title}</h2>
        </div>
        <Link to={to} className="group inline-flex items-center gap-1.5 text-sm font-semibold text-brown-dark hover:text-gold-700 shrink-0">View all <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" /></Link>
      </div>
      <div className="flex gap-6 overflow-x-auto pb-4 -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-hide snap-x">
        {loading
          ? Array.from({ length: 6 }).map((_, i) => <div key={i} className="min-w-[168px] max-w-[168px]"><div className="skeleton aspect-[2/3] rounded-lg" /><div className="skeleton h-3 mt-3 w-3/4" /></div>)
          : books.map((b, i) => <div key={b.id} className="min-w-[168px] max-w-[168px] snap-start"><BookCard book={b} index={i} /></div>)}
      </div>
    </Reveal>
  )
}

/** Slow-motion background video of the Wild Coast (Eastern Cape). A still frame is shown for reduced motion or data-saver users. */
const HERO_RATE = 0.5
function HeroVideo() {
  const reduce = useReducedMotion()
  const ref = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(true)
  const saveData = typeof navigator !== 'undefined' && (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true
  const still = Boolean(reduce) || saveData
  const toggle = () => {
    const v = ref.current
    if (!v) return
    if (v.paused) { v.play().catch(() => {}); setPlaying(true) } else { v.pause(); setPlaying(false) }
  }
  return (
    <>
      {still
        ? <img src="/video/hero-landscape-poster.jpg" alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover opacity-55" />
        : (
          <video ref={ref} autoPlay muted loop playsInline preload="auto" poster="/video/hero-landscape-poster.jpg" aria-hidden
            onLoadedMetadata={(e) => { e.currentTarget.playbackRate = HERO_RATE }}
            onPlay={(e) => { e.currentTarget.playbackRate = HERO_RATE }}
            className="absolute inset-0 h-full w-full object-cover opacity-60">
            <source src="/video/hero-landscape.webm" type="video/webm" />
          </video>
        )}
      <div className="absolute inset-0 bg-gradient-to-b from-charcoal/75 via-charcoal/60 to-charcoal pointer-events-none" aria-hidden />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(22,16,11,0.55),transparent_70%)] pointer-events-none" aria-hidden />
      {!still && (
        <button type="button" onClick={toggle} aria-label={playing ? 'Pause background video' : 'Play background video'}
          className="absolute bottom-5 right-5 z-10 grid h-10 w-10 place-items-center rounded-full border border-white/25 bg-black/40 text-white/80 backdrop-blur-sm transition hover:bg-black/60 hover:text-white">
          {playing ? <Pause size={16} /> : <Play size={16} />}
        </button>
      )}
      <a href="https://commons.wikimedia.org/wiki/File:Waterfall_Bluff.ogv"
        target="_blank" rel="noopener noreferrer" className="absolute bottom-5 left-5 z-10 text-[11px] text-white/45 hover:text-white/80">
        Waterfall Bluff, Wild Coast · Video: Soaring Heights Imagery, CC BY-SA 4.0
      </a>
    </>
  )
}

export default function HomePage() {
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  const featured = useAsync(() => catalogueApi.books({ featured: true, pageSize: 12 }), [])
  const recent = useAsync(() => catalogueApi.books({ pageSize: 12 }), [])
  const popular = useAsync(() => catalogueApi.books({ sort: 'popular', pageSize: 12 }), [])
  const languages = useAsync(() => catalogueApi.languages(), [])
  const genres = useAsync(() => catalogueApi.genres(), [])
  const plans = useAsync(() => catalogueApi.plans(), [])

  const libraryPlans = (plans.data ?? []).filter((p) => p.type === 'library' && p.price > 0)
  const fromPrice = libraryPlans.length ? libraryPlans.reduce((a, b) => (a.price <= b.price ? a : b)) : null
  const search = (e: React.FormEvent) => {
    e.preventDefault()
    navigate(`/browse${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''}`)
  }

  return (
    <div>
      {/* ------------------------------------------------ hero */}
      <section className="relative overflow-hidden bg-charcoal text-white">
        <HeroVideo />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-28 md:pt-32 md:pb-36 text-center">
          <motion.span initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold/10 px-4 py-1.5 text-sm font-medium text-gold">
            <span className="h-1.5 w-1.5 rounded-full bg-gold" aria-hidden /> South Africa's Indigenous Digital Library
          </motion.span>
          <motion.h1 initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08, duration: 0.6 }}
            className="mt-7 font-display font-bold text-[clamp(2.5rem,1.6rem+4vw,4.5rem)] leading-[1.08] text-white text-balance">
            Rooted in Knowledge.<br /><span className="text-gold">Growing</span> Africa's Stories.
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16, duration: 0.6 }}
            className="mt-6 mx-auto max-w-2xl font-serif text-lg md:text-xl leading-relaxed text-white/70">
            AMAGOSO HOLDINGS is a Durban-based digital platform preserving African indigenous literature in South Africa's official languages — partnering with libraries, schools and municipalities.
          </motion.p>
          <motion.form initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24, duration: 0.6 }}
            onSubmit={search} role="search" className="mt-10 mx-auto flex max-w-xl items-stretch overflow-hidden rounded-lg bg-white/10 ring-1 ring-white/15 backdrop-blur focus-within:ring-gold">
            <span className="grid place-items-center pl-4 text-white/50"><Search size={18} aria-hidden /></span>
            <label htmlFor="hero-search" className="sr-only">Search books</label>
            <input id="hero-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search books, authors, languages…" className="flex-1 min-w-0 bg-transparent px-3 py-3.5 text-[15px] text-white placeholder:text-white/45 focus:outline-none" />
            <button type="submit" className="bg-gold px-6 text-sm font-semibold text-charcoal hover:bg-gold-600 transition-colors">Search</button>
          </motion.form>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-sm">
            <Link to="/browse" className="inline-flex items-center gap-1.5 font-semibold text-gold hover:text-gold-300">Browse the collection <ArrowRight size={15} /></Link>
            <Link to="/libraries" className="inline-flex items-center gap-1.5 text-white/70 hover:text-white"><Building2 size={15} /> For institutions</Link>
          </motion.div>
        </div>
      </section>

      {/* ------------------------------------------------ promise strip */}
      <section className="border-b border-sand bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 grid gap-6 sm:grid-cols-3">
          {[
            { icon: LanguagesIcon, title: 'Every voice, every tongue', text: 'Literature across South Africa’s official languages.' },
            { icon: BookOpen, title: 'Read anywhere', text: 'In your browser, with your place and bookmarks saved.' },
            { icon: ShieldCheck, title: 'Fair to authors', text: 'Paid books and licensed library access — never pirated.' },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex items-start gap-3">
              <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-gold/15 text-gold-700"><Icon size={17} /></span>
              <div><p className="font-semibold text-charcoal text-sm">{title}</p><p className="text-sm text-charcoal-500">{text}</p></div>
            </div>
          ))}
        </div>
      </section>

      <div className="py-20 space-y-20">
        <Shelf eyebrow="Editorial selection" title="Featured Works" books={featured.data?.items ?? []} loading={featured.loading} to="/browse?featured=1" />
        <Shelf eyebrow="Just added" title="Recently published" books={recent.data?.items ?? []} loading={recent.loading} to="/browse" />
        <Shelf eyebrow="Readers love" title="Popular right now" books={popular.data?.items ?? []} loading={popular.loading} to="/browse?sort=popular" />
        {!recent.loading && !recent.error && (recent.data?.items.length ?? 0) === 0 && (
          <div className="max-w-3xl mx-auto px-4 text-center">
            <Diamond className="mx-auto text-copper-500" size={12} />
            <h2 className="mt-4 font-display text-display-md text-brown-dark">The shelves are being filled</h2>
            <p className="mt-3 text-charcoal-500">Our team is preparing the first titles. Create an account and we'll let you know when they're published.</p>
          </div>
        )}

        {/* ------------------------------------------------ languages & genres */}
        {((languages.data?.length ?? 0) > 0 || (genres.data?.length ?? 0) > 0) && (
          <Reveal as="section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid gap-12 lg:grid-cols-2">
            {(languages.data?.length ?? 0) > 0 && (
              <div>
                <Eyebrow>Read in your language</Eyebrow>
                <h2 className="mt-2 mb-6 font-display text-display-md text-brown-dark">Languages</h2>
                <div className="flex flex-wrap gap-2.5">
                  {languages.data!.map((l) => (
                    <Link key={l.id} to={`/browse?language=${l.id}`} className="group rounded-full border border-sand bg-white px-4 py-2 text-sm text-brown-dark transition-colors hover:border-brown-dark hover:bg-brown-dark hover:text-cream">
                      {l.name} <span className="text-charcoal-400 group-hover:text-cream/60">· {l.bookCount}</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
            {(genres.data?.length ?? 0) > 0 && (
              <div>
                <Eyebrow>Explore by kind</Eyebrow>
                <h2 className="mt-2 mb-6 font-display text-display-md text-brown-dark">Genres</h2>
                <div className="grid grid-cols-2 gap-3">
                  {genres.data!.slice(0, 8).map((g) => (
                    <Link key={g.id} to={`/browse?genre=${g.id}`} className="group flex items-center gap-3 rounded-2xl border border-sand bg-white p-2 pr-4 transition-shadow hover:shadow-soft">
                      <img src={genreImage(g.name)} alt="" aria-hidden loading="lazy" onError={imageFallback} className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                      <span className="flex-1 font-display text-lg text-brown-dark">{g.name}</span>
                      <span className="text-xs text-charcoal-400 group-hover:text-gold-700">{g.bookCount}</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </Reveal>
        )}

        {/* ------------------------------------------------ how it works */}
        <Reveal as="section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <Eyebrow className="justify-center">How it works</Eyebrow>
            <h2 className="mt-2 font-display text-display-lg text-brown-dark">Two ways to read</h2>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            <div className="group overflow-hidden rounded-2xl border border-sand bg-white shadow-soft">
              <div className="relative aspect-[16/6] overflow-hidden bg-charcoal">
                <img src="/images/genres/fiction.jpg" alt="" aria-hidden loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/45 to-transparent" aria-hidden />
                <span className="absolute bottom-4 left-8 md:left-10 grid h-11 w-11 place-items-center rounded-full bg-white text-gold-700 shadow-soft"><Sparkles size={20} /></span>
              </div>
              <div className="p-8 md:p-10 pt-6 md:pt-7">
              <h3 className="font-display text-3xl text-brown-dark">As an individual reader</h3>
              <ol className="mt-5 space-y-3 text-charcoal-600">
                {['Create a free account.', 'Buy the titles you want — you own them for good.', 'Read in your browser; your page and bookmarks are kept.'].map((t, i) => (
                  <li key={t} className="flex gap-3"><span className="font-display text-xl text-copper-500 leading-none">{i + 1}</span>{t}</li>
                ))}
              </ol>
              <Link to="/register" className="btn-primary mt-8 text-sm">Create an account</Link>
              </div>
            </div>
            <div className="relative overflow-hidden rounded-2xl bg-black p-8 md:p-10 text-cream shadow-lift">
              <img src="/images/books-in-hand.jpg" alt="" aria-hidden className="absolute inset-y-0 right-0 h-full w-3/4 object-cover object-right opacity-70" />
              <div className="absolute inset-0 bg-gradient-to-r from-black via-black/85 to-black/20 pointer-events-none" aria-hidden />
              <span className="relative grid h-11 w-11 place-items-center rounded-full bg-cream/10 text-copper-200"><Users size={20} /></span>
              <h3 className="relative mt-5 font-display text-3xl text-white">Through your library</h3>
              <ol className="relative mt-5 space-y-3 text-cream/80">
                {['Your library, school or organisation subscribes.', 'Your librarian invites you — you accept.', 'Read the library collection while the subscription is active.'].map((t, i) => (
                  <li key={t} className="flex gap-3"><span className="font-display text-xl text-copper-300 leading-none">{i + 1}</span>{t}</li>
                ))}
              </ol>
              <Link to="/libraries" className="relative mt-8 inline-flex items-center gap-2 rounded-lg bg-gold-600 px-6 py-3 text-sm font-semibold text-white hover:bg-gold-700">Library subscriptions <ArrowRight size={15} /></Link>
            </div>
          </div>
        </Reveal>

        {/* ------------------------------------------------ library CTA */}
        <Reveal as="section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 rounded-2xl border border-sand bg-white shadow-soft p-8 md:p-12 lg:grid-cols-[1.15fr_1fr] items-stretch">
            <div>
              <Eyebrow>For libraries, schools & organisations</Eyebrow>
              <h2 className="mt-3 font-display text-display-lg text-brown-dark">Give your community the whole collection.</h2>
              <p className="mt-4 text-charcoal-600 max-w-xl">One subscription, managed by your librarian: invite members, follow reading activity, and pay by invoice or online. Our operations team sets you up.</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/libraries#apply" className="btn-primary text-sm">Apply for a library account</Link>
                <Link to="/pricing" className="btn-secondary text-sm">See pricing</Link>
              </div>
              <div className="mt-8">
              <ul className="space-y-3">
                {[
                  ['Managed membership', 'Members join by invitation and consent; you can suspend or remove library access at any time.'],
                  ['Reading reports', 'Active readers, minutes read and the most-read titles.'],
                  [fromPrice ? `From ${money(fromPrice.price, fromPrice.currency)} per ${fromPrice.billingInterval === 'yearly' ? 'year' : fromPrice.billingInterval === 'quarterly' ? 'quarter' : 'month'}` : 'Plans for every size', 'Monthly, quarterly or yearly plans, invoiced in rand.'],
                ].map(([t, d]) => (
                  <li key={t} className="flex gap-3 rounded-2xl bg-white/70 p-4 border border-sand">
                    <Diamond size={7} className="mt-1 text-copper-500 shrink-0" />
                    <div><p className="font-semibold text-brown-dark text-sm">{t}</p><p className="text-sm text-charcoal-500">{d}</p></div>
                  </li>
                ))}
              </ul>
              </div>
            </div>
            <div className="relative h-full min-h-[320px] overflow-hidden rounded-xl">
              <img src="/images/browsing-books.jpg" alt="Readers browsing a table of books" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-charcoal/60 to-transparent" aria-hidden />
            </div>
          </div>
        </Reveal>

        {/* ------------------------------------------------ about */}
        <Reveal as="section" className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <Diamond className="mx-auto text-copper-500" size={12} />
          <blockquote className="mt-6 font-display text-[clamp(1.6rem,1.2rem+1.6vw,2.6rem)] leading-snug text-brown-dark text-balance">
            “<em>Amagoso</em> means branches. We exist to carry African knowledge outward — while staying rooted in our languages and ways of knowing.”
          </blockquote>
          <div className="mt-8 flex justify-center gap-3">
            <Link to="/about" className="btn-secondary text-sm">Our story</Link>
            <Link to="/contact" className="btn-ghost text-sm">Contact us</Link>
          </div>
        </Reveal>
      </div>
    </div>
  )
}

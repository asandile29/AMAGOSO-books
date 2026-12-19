import { Link } from 'react-router-dom'
import { BookOpen, Building2, Eye, Heart, Mail, MapPin, Target, Users } from 'lucide-react'
import { catalogueApi } from '@/lib/api'
import { useAsync } from '@/lib/useAsync'
import { money } from '@/lib/format'
import { AsyncView, EmptyState } from '@/components/ui'
import type { Lookup } from '@/lib/types'

const CONTACT_EMAIL = 'andisomagoso@gmail.com'

function Hero({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle?: string }) {
  return (
    <section className="bg-brown-dark py-14 border-b-4 border-gold/40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <p className="text-gold-200 text-xs font-semibold tracking-[0.16em] uppercase mb-2">{eyebrow}</p>
        <h1 className="text-brown-warm font-display text-3xl md:text-4xl">{title}</h1>
        {subtitle && <p className="text-charcoal-100 mt-3 max-w-2xl">{subtitle}</p>}
      </div>
    </section>
  )
}

function LookupGrid({ items, param, noun }: { items: Lookup[]; param: 'language' | 'genre'; noun: string }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((l) => (
        <Link key={l.id} to={`/browse?${param}=${l.id}`} className="group rounded-2xl border border-brown-border/60 bg-white p-6 hover:shadow-lg transition-shadow">
          <div className="flex items-start justify-between">
            <h2 className="font-display text-xl text-brown-dark">{l.name}</h2>
            {l.code && <span className="text-xs text-charcoal-400 uppercase">{l.code}</span>}
          </div>
          {l.description && <p className="mt-2 text-sm text-charcoal-500 line-clamp-2">{l.description}</p>}
          <p className="mt-4 text-sm text-brown-rich group-hover:underline">{l.bookCount} {l.bookCount === 1 ? 'book' : 'books'} → Browse {noun}</p>
        </Link>
      ))}
    </div>
  )
}

export function LanguagesPage() {
  const state = useAsync(() => catalogueApi.languages(), [])
  return (
    <div>
      <Hero eyebrow="Languages" title="Read in your language" subtitle="Literature across South Africa's official languages." />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <AsyncView state={state} empty={<EmptyState title="No languages yet" />}>{(d) => <LookupGrid items={d} param="language" noun="language" />}</AsyncView>
      </div>
    </div>
  )
}

export function GenresPage() {
  const state = useAsync(() => catalogueApi.genres(), [])
  return (
    <div>
      <Hero eyebrow="Genres" title="Explore by genre" subtitle="Folk tales, poetry, history, fiction and more." />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <AsyncView state={state} empty={<EmptyState title="No genres yet" message="Genres appear here once the catalogue team adds them." />}>{(d) => <LookupGrid items={d} param="genre" noun="genre" />}</AsyncView>
      </div>
    </div>
  )
}

export function LibrariesPage() {
  const libraries = useAsync(() => catalogueApi.libraries(), [])
  return (
    <div>
      <Hero eyebrow="For libraries" title="Give your community the whole collection" subtitle="Libraries, schools and organisations subscribe once; every member reads the full published catalogue." />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div>
          <div className="grid gap-4 sm:grid-cols-3 mb-12">
            {[
              { icon: Users, title: 'Managed members', text: 'Your administrator invites members by email and can suspend or remove access at any time.' },
              { icon: BookOpen, title: 'Whole catalogue', text: 'Members read every published title while your subscription is active.' },
              { icon: Building2, title: 'Usage reports', text: 'See reading activity, active members and the most-read books.' },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl border border-brown-border/60 bg-brown-warm p-5">
                <Icon className="text-gold-600 mb-3" size={22} />
                <h2 className="font-display text-lg text-brown-dark">{title}</h2>
                <p className="text-sm text-charcoal-500 mt-1">{text}</p>
              </div>
            ))}
          </div>
          <h2 className="font-display text-2xl text-brown-dark mb-4">Partner libraries</h2>
          <AsyncView state={libraries} empty={<EmptyState title="Partner libraries will be listed here" message="Be among the first institutions on Amagoso." />}>
            {(d) => (
              <ul className="grid gap-3 sm:grid-cols-2">
                {d.map((l) => (
                  <li key={l.id} className="rounded-xl border border-brown-border/60 bg-white p-4">
                    <p className="font-semibold text-brown-dark">{l.name}</p>
                    <p className="text-sm text-charcoal-500 flex items-center gap-1 mt-1"><MapPin size={13} /> {[l.city, l.province].filter(Boolean).join(', ') || 'South Africa'}</p>
                  </li>
                ))}
              </ul>
            )}
          </AsyncView>
        </div>
        <aside className="rounded-2xl bg-brown-dark text-white p-6 h-fit">
          <h2 className="font-display text-xl">Bring Amagoso to your library</h2>
          <p className="text-sm text-charcoal-100 mt-2">Our team sets up your library account and your administrator. Email us with your institution's name and approximate number of readers.</p>
          <p className="mt-5 text-sm"><Mail size={14} className="inline mr-1" /> {CONTACT_EMAIL}</p>
          <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Library subscription enquiry')}`} className="mt-4 inline-block rounded-lg bg-white text-brown-dark px-4 py-2 text-sm font-semibold">Email Amagoso</a>
        </aside>
      </div>
    </div>
  )
}

export function PricingPage() {
  const plans = useAsync(() => catalogueApi.plans(), [])
  return (
    <div className="bg-brown-ivory min-h-[70vh]">
      <Hero eyebrow="Pricing" title="How access works" subtitle="Buy the books you want, or read everything through your library." />
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid md:grid-cols-2 gap-6">
        <article className="bg-brown-warm border border-brown-border rounded-2xl p-8">
          <p className="text-brown-rich text-xs tracking-[0.14em] uppercase mb-2">Individual readers</p>
          <h2 className="font-display text-3xl text-brown-dark mb-3">Buy individual books</h2>
          <p className="text-charcoal-500 mb-6">Each book shows its price. Once paid, it stays in your library with reading progress and bookmarks.</p>
          <Link to="/browse" className="btn-primary">Browse books</Link>
        </article>
        <article className="bg-brown-warm border border-brown-border rounded-2xl p-8">
          <p className="text-brown-rich text-xs tracking-[0.14em] uppercase mb-2">Institutions</p>
          <h2 className="font-display text-3xl text-brown-dark mb-3">Library subscriptions</h2>
          <AsyncView state={plans} empty={<p className="text-charcoal-500 mb-6">Contact us for institutional pricing.</p>}
            isEmpty={(d) => d.filter((p) => p.type === 'library').length === 0}>
            {(d) => (
              <ul className="space-y-2 mb-6">
                {d.filter((p) => p.type === 'library').map((p) => (
                  <li key={p.id} className="text-charcoal-600 text-sm">
                    <span className="font-semibold text-brown-dark">{p.name}</span>
                    {' — '}{p.price > 0 ? `${money(p.price, p.currency)} / ${p.billingInterval === 'yearly' ? 'year' : 'month'}` : 'pricing on request'}
                    {p.maxUsers ? ` · up to ${p.maxUsers} members` : ''}
                  </li>
                ))}
              </ul>
            )}
          </AsyncView>
          <Link to="/libraries" className="btn-secondary">For libraries</Link>
        </article>
      </section>
    </div>
  )
}

export function AboutPage() {
  return (
    <div>
      <Hero eyebrow="Our story" title="About Amagoso Holdings" />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
        <section className="space-y-4 text-charcoal-700 leading-relaxed">
          <p>Amagoso Holdings was founded in Durban, KwaZulu-Natal with a simple but urgent belief: African knowledge belongs to African people, and the digital revolution must not leave indigenous literature behind.</p>
          <p>The name <em>Amagoso</em> — "branches" in isiZulu — reflects our vision: to extend outward and carry knowledge to every corner of the continent, while remaining rooted in African heritage, languages and ways of knowing.</p>
        </section>
        <div className="grid md:grid-cols-3 gap-5">
          {[
            { icon: Target, title: 'Mission', text: 'To digitise, preserve and widen access to African literature for every library, school and reader.' },
            { icon: Eye, title: 'Vision', text: 'Every African child able to read stories from their own culture, in their own language.' },
            { icon: Heart, title: 'Values', text: 'Ubuntu · Preservation · Accessibility · Community · Language justice · Author dignity' },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-2xl p-6 border border-brown-border/60 border-l-4 border-l-gold bg-brown-warm">
              <Icon size={22} className="text-gold-600 mb-3" />
              <h2 className="font-display text-lg text-brown-dark mb-1">{title}</h2>
              <p className="text-sm text-charcoal-600">{text}</p>
            </div>
          ))}
        </div>
        <div className="rounded-2xl bg-brown-dark p-8 text-center">
          <h2 className="text-white font-display text-2xl mb-3">Get involved</h2>
          <p className="text-charcoal-100 mb-6">Libraries, authors and partners — we would love to hear from you.</p>
          <Link to="/contact" className="inline-block rounded-lg bg-white text-brown-dark px-5 py-2.5 text-sm font-semibold">Contact us</Link>
        </div>
      </div>
    </div>
  )
}

export function ContactPage() {
  const topics = ['Library subscription', 'Reader support', 'Payments and refunds', 'Publishing with Amagoso', 'Something else']
  return (
    <div>
      <Hero eyebrow="Contact" title="Talk to Amagoso" subtitle="We usually reply within two working days." />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="rounded-2xl border border-brown-border/60 bg-brown-warm p-6 mb-8">
          <p className="text-sm text-charcoal-500">Email</p>
          <p className="font-display text-xl text-brown-dark">{CONTACT_EMAIL}</p>
        </div>
        <h2 className="font-display text-xl text-brown-dark mb-3">Choose a topic</h2>
        <p className="text-sm text-charcoal-500 mb-4">Each option opens your email app with the topic filled in.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {topics.map((t) => (
            <a key={t} href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(t)}`} className="rounded-xl border border-brown-border/60 bg-white px-4 py-3 text-sm text-brown-dark hover:bg-brown-ivory">{t}</a>
          ))}
        </div>
      </div>
    </div>
  )
}

export function NotFoundPage() {
  return (
    <div className="min-h-[60vh] grid place-items-center px-4 text-center">
      <div>
        <p className="font-display text-7xl text-brown-ivory">404</p>
        <h1 className="font-display text-2xl text-brown-dark mt-2">Page not found</h1>
        <p className="text-charcoal-500 mt-2 mb-6">The page you're looking for doesn't exist or has moved.</p>
        <Link to="/" className="btn-primary text-sm">Go home</Link>
      </div>
    </div>
  )
}

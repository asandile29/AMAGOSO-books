import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Building2, CheckCircle2, Eye, Heart, Mail, MapPin, Phone, Target, Users } from 'lucide-react'
import { catalogueApi, publicFormsApi, toApiError } from '@/lib/api'
import { genreImage, languageImage, imageFallback } from '@/lib/imagery'
import { PHOTO_CREDITS } from '@/lib/credits'
import { useAsync } from '@/lib/useAsync'
import { money } from '@/lib/format'
import { AsyncView, Button, EmptyState, Field, FormError, Input, Select, Textarea } from '@/components/ui'
import { Diamond, Eyebrow, Reveal } from '@/components/brand'
import type { Lookup, Plan } from '@/lib/types'

const per = (p: Plan) => (p.billingInterval === 'yearly' ? 'year' : p.billingInterval === 'quarterly' ? 'quarter' : 'month')

function Hero({ eyebrow, title, subtitle, image = '/images/bookshelf.jpg' }: { eyebrow: string; title: string; subtitle?: string; image?: string }) {
  return (
    <section className="relative overflow-hidden bg-charcoal text-white">
      <img src={image} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover opacity-30" />
      <div className="absolute inset-0 bg-gradient-to-r from-charcoal via-charcoal/90 to-charcoal/55 pointer-events-none" aria-hidden />
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-20">
        <Eyebrow className="!text-gold">{eyebrow}</Eyebrow>
        <h1 className="mt-3 font-display font-bold text-display-lg text-white max-w-3xl text-balance">{title}</h1>
        {subtitle && <p className="mt-4 font-serif text-lg text-white/70 max-w-2xl">{subtitle}</p>}
      </div>
    </section>
  )
}

/** Hidden from people; bots fill it in and the server discards the submission. */
function Honeypot({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
      <label>Website<input tabIndex={-1} autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} /></label>
    </div>
  )
}

/** Feature card with a photograph header; the icon sits on the photo. */
function PhotoCard({ image, icon: Icon, title, children }: { image: string; icon: typeof Users; title: string; children: React.ReactNode }) {
  return (
    <div className="group flex flex-col overflow-hidden rounded-3xl border border-sand bg-white shadow-soft transition duration-300 hover:-translate-y-1 hover:shadow-lift">
      <div className="relative aspect-[16/10] overflow-hidden bg-charcoal">
        <img src={image} alt="" aria-hidden loading="lazy" onError={imageFallback} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent" aria-hidden />
        <span className="absolute bottom-4 left-5 grid h-10 w-10 place-items-center rounded-full bg-white text-gold-700 shadow-soft"><Icon size={19} /></span>
      </div>
      <div className="flex-1 p-7">
        <h2 className="font-display text-2xl text-brown-dark">{title}</h2>
        <div className="mt-2 text-sm leading-relaxed text-charcoal-600">{children}</div>
      </div>
    </div>
  )
}

function Sent({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-8 text-center">
      <CheckCircle2 className="mx-auto text-emerald-700" size={32} />
      <h2 className="mt-3 font-display text-3xl text-brown-dark">{title}</h2>
      <div className="mt-2 text-sm text-charcoal-600">{children}</div>
    </div>
  )
}

function LookupGrid({ items, param, noun }: { items: Lookup[]; param: 'language' | 'genre'; noun: string }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((l, i) => (
        <Link key={l.id} to={`/browse?${param}=${l.id}`} className="group overflow-hidden rounded-2xl border border-sand bg-white shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-lift animate-slide-up" style={{ animationDelay: `${Math.min(i, 12) * 50}ms`, animationFillMode: 'both' }}>
          <div className="relative aspect-[16/10] overflow-hidden bg-brown-dark">
            <img src={param === 'language' ? languageImage(l.code) : genreImage(l.name)} onError={imageFallback} alt="" loading="lazy"
              className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105" />
            <div className="absolute inset-0 bg-gradient-to-t from-brown-dark/90 via-brown-dark/30 to-transparent" aria-hidden />
            {l.code && <span className="absolute right-3 top-3 rounded-full bg-black/50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-gold-300 backdrop-blur-sm">{l.code}</span>}
            <h2 className="absolute bottom-4 left-5 right-5 font-display text-3xl text-white drop-shadow">{l.name}</h2>
          </div>
          <div className="p-5">
            {l.description && <p className="text-sm text-charcoal-500 line-clamp-2">{l.description}</p>}
            <p className={`${l.description ? 'mt-3' : ''} flex items-center justify-between text-sm`}>
              <span className="text-charcoal-600">{l.bookCount} {l.bookCount === 1 ? 'book' : 'books'}</span>
              <span className="inline-flex items-center gap-1 font-semibold text-gold-700 transition-transform group-hover:translate-x-0.5">Browse {noun} →</span>
            </p>
          </div>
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
      <Hero image="/images/browsing-books.jpg" eyebrow="For libraries, schools & organisations" title="Give your community the whole collection" subtitle="Subscribe once; your librarian invites members, and every member reads the library collection while the subscription is active." />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-20">
        <Reveal className="grid gap-5 sm:grid-cols-3">
          {[
            { icon: Users, image: '/images/cards/members.jpg', title: 'Managed membership', text: 'Your librarian invites members by email. People join when they accept, and you can suspend or remove library access at any time.' },
            { icon: BookOpen, image: '/images/genres/academic.jpg', title: 'The library collection', text: 'Members read every published title made available to libraries, in the browser, with progress and bookmarks.' },
            { icon: Building2, image: '/images/genres/nonfiction.jpg', title: 'Reports & invoices', text: 'See active readers and most-read books. Pay online or by EFT against an invoice; renewals are reminded in advance.' },
          ].map(({ icon, image, title, text }) => (
            <PhotoCard key={title} image={image} icon={icon} title={title}>{text}</PhotoCard>
          ))}
        </Reveal>

        <Reveal>
          <ol className="grid gap-6 md:grid-cols-4">
            {['Apply below', 'Our operations team reviews and registers your library', 'Your librarian accepts the invitation and starts a plan or trial', 'Invite members and start reading'].map((t, i) => (
              <li key={t} className="border-t border-brown-dark/20 pt-4"><span className="font-display text-4xl text-copper-500">{i + 1}</span><p className="mt-2 text-sm text-charcoal-700">{t}</p></li>
            ))}
          </ol>
        </Reveal>

        <div id="apply" className="mx-auto max-w-3xl space-y-14 scroll-mt-24">
          <LibraryApplicationForm />
          <aside className="text-center">
            <h2 className="font-display text-2xl text-brown-dark mb-4">Partner libraries</h2>
            <AsyncView state={libraries} empty={<p className="text-sm text-charcoal-500">Be among the first institutions on Amagoso.</p>}>
              {(d) => (
                <ul className="grid gap-3 sm:grid-cols-2 text-left">
                  {d.map((l) => (
                    <li key={l.id} className="rounded-2xl border border-sand bg-white p-4">
                      <p className="font-semibold text-brown-dark">{l.name}</p>
                      <p className="text-sm text-charcoal-500 flex items-center gap-1 mt-1"><MapPin size={13} /> {[l.city, l.province].filter(Boolean).join(', ') || 'South Africa'}</p>
                    </li>
                  ))}
                </ul>
              )}
            </AsyncView>
          </aside>
        </div>
      </div>
    </div>
  )
}

function LibraryApplicationForm() {
  const plans = useAsync(() => catalogueApi.plans().then((p) => p.filter((x) => x.type === 'library')), [])
  const blank = { organisationName: '', organisationType: 'Public library', contactPerson: '', email: '', phone: '', address: '', city: '', province: '', estimatedMembers: '', planId: '', message: '', website: '' }
  const [form, setForm] = useState(blank)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value })
  const n = (v: string) => v.trim() || null
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setError(null)
    try {
      await publicFormsApi.applyForLibrary({
        organisationName: form.organisationName.trim(), organisationType: n(form.organisationType), contactPerson: form.contactPerson.trim(), email: form.email.trim(),
        phone: n(form.phone), address: n(form.address), city: n(form.city), province: n(form.province),
        estimatedMembers: form.estimatedMembers ? Number(form.estimatedMembers) : null, planId: form.planId || null, message: n(form.message), website: n(form.website),
      })
      setDone(true)
    } catch (err) { setError(toApiError(err).message) } finally { setBusy(false) }
  }
  if (done) return <Sent title="Application received">Thank you. Our library operations team will review it and contact {form.email} — usually within two working days.</Sent>
  return (
    <form onSubmit={submit} className="relative rounded-3xl border border-sand bg-white p-6 sm:p-10 shadow-lift space-y-4">
      <div className="text-center pb-2">
        <Eyebrow className="justify-center">Apply</Eyebrow>
        <h2 className="mt-2 font-display text-3xl text-brown-dark">Apply for a library account</h2>
        <p className="mt-2 text-sm text-charcoal-500">No payment is taken now. We'll confirm your details, then invite your librarian.</p>
      </div>
      <Honeypot value={form.website} onChange={(v) => setForm({ ...form, website: v })} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Organisation name">{(id) => <Input id={id} required minLength={2} maxLength={160} value={form.organisationName} onChange={set('organisationName')} />}</Field>
        <Field label="Type">{(id) => <Select id={id} value={form.organisationType} onChange={set('organisationType')}>{['Public library', 'School', 'University or college', 'Community organisation', 'Company', 'Other'].map((t) => <option key={t}>{t}</option>)}</Select>}</Field>
        <Field label="Contact person">{(id) => <Input id={id} required minLength={2} maxLength={120} value={form.contactPerson} onChange={set('contactPerson')} />}</Field>
        <Field label="Contact email" hint="The first librarian invitation goes here.">{(id) => <Input id={id} type="email" required maxLength={160} value={form.email} onChange={set('email')} />}</Field>
        <Field label="Phone">{(id) => <Input id={id} maxLength={30} value={form.phone} onChange={set('phone')} />}</Field>
        <Field label="Approximate number of readers">{(id) => <Input id={id} type="number" min={0} value={form.estimatedMembers} onChange={set('estimatedMembers')} />}</Field>
        <Field label="City">{(id) => <Input id={id} maxLength={80} value={form.city} onChange={set('city')} />}</Field>
        <Field label="Province">{(id) => <Input id={id} maxLength={60} value={form.province} onChange={set('province')} />}</Field>
      </div>
      <Field label="Address">{(id) => <Input id={id} maxLength={250} value={form.address} onChange={set('address')} />}</Field>
      {(plans.data?.length ?? 0) > 0 && (
        <Field label="Plan you're interested in (optional)">{(id) => <Select id={id} value={form.planId} onChange={set('planId')}><option value="">Not sure yet</option>{plans.data!.map((p) => <option key={p.id} value={p.id}>{p.name}{p.price > 0 ? ` — ${money(p.price, p.currency)} / ${per(p)}` : ''}</option>)}</Select>}</Field>
      )}
      <Field label="Anything we should know?">{(id) => <Textarea id={id} rows={3} maxLength={2000} value={form.message} onChange={set('message')} />}</Field>
      <FormError message={error} />
      <div className="flex justify-center pt-2"><Button type="submit" loading={busy} className="min-w-[220px]">Submit application</Button></div>
    </form>
  )
}

export function PricingPage() {
  const plans = useAsync(() => catalogueApi.plans(), [])
  return (
    <div className="min-h-[70vh]">
      <Hero eyebrow="Pricing" title="How access works" subtitle="Buy the books you want, or read everything through your library." />
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid md:grid-cols-2 gap-6">
        <article className="group flex flex-col overflow-hidden bg-white border border-sand rounded-3xl shadow-soft transition duration-300 hover:shadow-lift">
          <div className="relative aspect-[16/7] overflow-hidden bg-charcoal"><img src="/images/browsing-books.jpg" alt="" aria-hidden loading="lazy" onError={imageFallback} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" /><div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" aria-hidden /></div>
          <div className="flex-1 p-8">
          <p className="eyebrow mb-3">Individual readers</p>
          <h2 className="font-display text-3xl text-brown-dark mb-3">Buy individual books</h2>
          <p className="text-charcoal-500 mb-6">Each book shows its price. Once paid, it stays in your library with reading progress and bookmarks.</p>
          <Link to="/browse" className="btn-primary">Browse books</Link>
          </div>
        </article>
        <article className="group flex flex-col overflow-hidden bg-white border border-sand rounded-3xl shadow-soft transition duration-300 hover:shadow-lift">
          <div className="relative aspect-[16/7] overflow-hidden bg-charcoal"><img src="/images/login.jpg" alt="" aria-hidden loading="lazy" onError={imageFallback} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" /><div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" aria-hidden /></div>
          <div className="flex-1 p-8">
          <p className="eyebrow mb-3">Institutions</p>
          <h2 className="font-display text-3xl text-brown-dark mb-3">Library subscriptions</h2>
          <AsyncView state={plans} empty={<p className="text-charcoal-500 mb-6">Plans are being finalised — apply and our team will quote you.</p>}
            isEmpty={(d) => d.filter((p) => p.type === 'library').length === 0}>
            {(d) => (
              <ul className="space-y-2 mb-6">
                {d.filter((p) => p.type === 'library').map((p) => (
                  <li key={p.id} className="text-charcoal-600 text-sm">
                    <span className="font-semibold text-brown-dark">{p.name}</span>
                    {' — '}{p.price > 0 ? `${money(p.price, p.currency)} / ${per(p)}` : 'pricing on request'}
                    {p.maxUsers ? ` · up to ${p.maxUsers} members` : ''}
                  </li>
                ))}
              </ul>
            )}
          </AsyncView>
          <Link to="/libraries#apply" className="btn-secondary">Apply for a library account</Link>
          </div>
        </article>
      </section>
    </div>
  )
}

export function AboutPage() {
  return (
    <div>
      <Hero image="/images/books-in-hand.jpg" eyebrow="Our story" title="About Amagoso Holdings" />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
        <section className="space-y-5 text-lg text-charcoal-700 leading-relaxed">
          <p>Amagoso Holdings was founded in Durban, KwaZulu-Natal with a simple but urgent belief: African knowledge belongs to African people, and the digital revolution must not leave indigenous literature behind.</p>
          <p>The name <em>Amagoso</em> — "branches" in isiZulu — reflects our vision: to extend outward and carry knowledge to every corner of the continent, while remaining rooted in African heritage, languages and ways of knowing.</p>
        </section>
        <div className="grid md:grid-cols-3 gap-5">
          {[
            { icon: Target, image: '/images/genres/poetry.jpg', title: 'Mission', text: 'To digitise, preserve and widen access to African literature for every library, school and reader.' },
            { icon: Eye, image: '/images/genres/children.jpg', title: 'Vision', text: 'Every African child able to read stories from their own culture, in their own language.' },
            { icon: Heart, image: '/images/genres/folklore.jpg', title: 'Values', text: 'Ubuntu · Preservation · Accessibility · Community · Language justice · Author dignity' },
          ].map(({ icon, image, title, text }) => (
            <PhotoCard key={title} image={image} icon={icon} title={title}>{text}</PhotoCard>
          ))}
        </div>
        <div className="rounded-3xl bg-brown-dark p-10 text-center">
          <Diamond className="mx-auto text-copper-300 mb-4" size={10} />
          <h2 className="text-white font-display text-3xl mb-3">Get involved</h2>
          <p className="text-cream/70 mb-6">Libraries, authors and partners — we would love to hear from you.</p>
          <Link to="/contact" className="inline-block rounded-lg bg-gold-600 text-white px-6 py-3 text-sm font-semibold hover:bg-gold-700">Contact us</Link>
        </div>
        <details id="photo-credits" className="mt-12 rounded-2xl border border-sand bg-white p-6 text-sm">
          <summary className="cursor-pointer font-semibold text-charcoal">Photography credits</summary>
          <p className="mt-3 text-charcoal-500">Photographs from Wikimedia Commons, used under the licences shown.</p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {PHOTO_CREDITS.map((c) => (
              <li key={c.file} className="text-charcoal-600">
                <a href={c.source} target="_blank" rel="noopener noreferrer" className="text-gold-700 hover:underline">{c.file}</a>
                {' '}— {c.author}, {c.license}
              </li>
            ))}
          </ul>
        </details>
      </div>
    </div>
  )
}

export function ContactPage() {
  const site = useAsync(() => catalogueApi.siteInfo(), [])
  const topics = [
    { value: 'general', label: 'General question' }, { value: 'library_account', label: 'Library subscription' }, { value: 'reading', label: 'Reader support' },
    { value: 'billing', label: 'Payments and refunds' }, { value: 'book_content', label: 'Books and publishing' }, { value: 'technical', label: 'Technical problem' },
  ]
  const blank = { name: '', email: '', subject: '', message: '', category: 'general', website: '' }
  const [form, setForm] = useState(blank)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value })
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setError(null)
    try {
      const res = await publicFormsApi.contact({ name: form.name.trim(), email: form.email.trim(), subject: form.subject.trim(), message: form.message.trim(), category: form.category, website: form.website || undefined })
      setDone(res.data?.ticketNumber ?? '')
    } catch (err) { setError(toApiError(err).message) } finally { setBusy(false) }
  }
  return (
    <div>
      <Hero eyebrow="Contact & support" title="Talk to Amagoso" subtitle="Questions about books, payments or library subscriptions — we usually reply within two working days." />
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
        {done !== null ? (
          <Sent title="Message sent">{done ? <>Your reference is <strong className="font-mono">{done}</strong>. </> : null}We'll reply to {form.email}. Already have an account? You can follow requests under <Link to="/dashboard/support" className="underline">Help & support</Link>.</Sent>
        ) : (
          <form onSubmit={submit} className="relative rounded-3xl border border-sand bg-white p-6 sm:p-10 shadow-lift space-y-4">
            <div className="text-center pb-2">
              <Eyebrow className="justify-center">Send a message</Eyebrow>
              <h2 className="mt-2 font-display text-3xl text-brown-dark">How can we help?</h2>
            </div>
            <Honeypot value={form.website} onChange={(v) => setForm({ ...form, website: v })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Your name">{(id) => <Input id={id} required minLength={2} maxLength={120} value={form.name} onChange={set('name')} />}</Field>
              <Field label="Email">{(id) => <Input id={id} type="email" required maxLength={160} value={form.email} onChange={set('email')} />}</Field>
            </div>
            <Field label="Topic">{(id) => <Select id={id} value={form.category} onChange={set('category')}>{topics.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</Select>}</Field>
            <Field label="Subject">{(id) => <Input id={id} required minLength={3} maxLength={160} value={form.subject} onChange={set('subject')} />}</Field>
            <Field label="Message" hint="Please don't include passwords or card numbers.">{(id) => <Textarea id={id} required minLength={10} maxLength={5000} rows={6} value={form.message} onChange={set('message')} />}</Field>
            <FormError message={error} />
            <div className="flex justify-center pt-2"><Button type="submit" loading={busy} className="min-w-[220px]">Send message</Button></div>
          </form>
        )}
        <aside className="grid gap-4 sm:grid-cols-2">
          {site.data?.supportEmail && <div className="rounded-2xl border border-sand bg-cream p-5"><p className="eyebrow mb-1"><Mail size={12} className="inline mr-1" />Email</p><p className="font-display text-xl text-brown-dark break-all">{site.data.supportEmail}</p></div>}
          {site.data?.supportPhone && <div className="rounded-2xl border border-sand bg-cream p-5"><p className="eyebrow mb-1"><Phone size={12} className="inline mr-1" />Phone</p><p className="font-display text-xl text-brown-dark">{site.data.supportPhone}</p></div>}
          <div className="rounded-2xl border border-sand bg-white p-5 text-sm text-charcoal-600 sm:col-span-2 text-center">
            <p className="font-semibold text-brown-dark">Representing a library?</p>
            <p className="mt-1">Use the <Link to="/libraries#apply" className="underline">library application</Link> to get set up — it goes straight to our operations team.</p>
          </div>
        </aside>
      </div>
    </div>
  )
}

export function NotFoundPage() {
  return (
    <div className="min-h-[60vh] grid place-items-center px-4 text-center">
      <div>
        <p className="font-display text-8xl text-copper-200">404</p>
        <h1 className="font-display text-2xl text-brown-dark mt-2">Page not found</h1>
        <p className="text-charcoal-500 mt-2 mb-6">The page you're looking for doesn't exist or has moved.</p>
        <Link to="/" className="btn-primary text-sm">Go home</Link>
      </div>
    </div>
  )
}

import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Bell, BookMarked, BookOpen, Clock, Library, Mail, Receipt as ReceiptIcon, ShoppingBag, Sparkles, Trash2 } from 'lucide-react'
import { meApi, toApiError } from '@/lib/api'
import { useAsync } from '@/lib/useAsync'
import { date, dateTime, duration, money } from '@/lib/format'
import { ROLE_LABELS } from '@/lib/roles'
import { useAuth, authErrorMessage } from '@/store/auth'
import { supabase } from '@/lib/supabase'
import { toast } from '@/store/toast'
import { BookCover, ProgressBar } from '@/components/books'
import { AsyncView, Badge, Button, Card, ConfirmDialog, EmptyState, Field, FormError, Input, Modal, PageHeader, StatCard, Table, Td } from '@/components/ui'
import { BookGrid } from '@/components/books'
import { passwordProblem } from '@/pages/auth/AuthPages'
import type { MyBook, Receipt } from '@/lib/types'

function LibraryBanner() {
  const { me } = useAuth()
  if (!me?.libraryAccess) return null
  return (
    <div className="mb-6 flex items-start gap-3 rounded-2xl border border-copper-200 bg-copper-50 p-4">
      <Library className="text-gold-700 mt-0.5" size={20} />
      <div className="text-sm">
        <p className="font-semibold text-brown-dark">You read through {me.libraryAccess.libraryName}</p>
        <p className="text-charcoal-600">Every published book in the catalogue is open to you{me.libraryAccess.subscriptionEndsOn ? ` until ${date(me.libraryAccess.subscriptionEndsOn)}` : ''}. <Link to="/browse" className="underline">Browse books</Link></p>
      </div>
    </div>
  )
}

function MyBookTile({ item }: { item: MyBook }) {
  return (
    <div className="flex gap-4 rounded-2xl border border-brown-border/60 bg-white p-4">
      <Link to={`/books/${item.book.id}`} className="w-20 shrink-0 overflow-hidden rounded-lg border border-brown-border/60"><BookCover title={item.book.title} author={item.book.authorName} coverUrl={item.book.coverUrl} /></Link>
      <div className="flex-1 min-w-0">
        <p className="font-display text-brown-dark leading-snug line-clamp-2">{item.book.title}</p>
        <p className="text-xs text-charcoal-500 mt-0.5">{item.book.authorName}</p>
        <div className="mt-2 flex items-center gap-2 text-xs text-charcoal-500">
          <Badge value={item.via === 'purchase' ? 'active' : 'pending'} label={item.via === 'purchase' ? 'Purchased' : 'Library'} />
          {item.lastReadAt && <span>Last read {date(item.lastReadAt)}</span>}
        </div>
        <div className="mt-3"><ProgressBar value={item.progressPercentage} /></div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-xs text-charcoal-400">{Math.round(item.progressPercentage)}%{item.currentPage && item.totalPages ? ` · page ${item.currentPage} of ${item.totalPages}` : ''}</span>
          <Link to={`/read/${item.book.id}`} className="inline-flex items-center gap-1.5 rounded-lg bg-brown-dark px-3 py-1.5 text-xs font-semibold text-white hover:bg-brown-rich"><BookOpen size={13} /> {item.progressPercentage > 0 ? 'Continue' : 'Read'}</Link>
        </div>
      </div>
    </div>
  )
}

export function ReaderOverview() {
  const { me } = useAuth()
  const books = useAsync(() => meApi.library(), [])
  const history = useAsync(() => meApi.history(), [])
  const inProgress = (books.data ?? []).filter((b) => b.progressPercentage > 0 && b.progressPercentage < 100).slice(0, 4)
  const minutes = Math.round((history.data ?? []).reduce((s, h) => s + h.durationSeconds, 0) / 60)

  return (
    <div>
      <PageHeader title={`Welcome${me?.firstName ? `, ${me.firstName}` : ''}`} subtitle={me ? ROLE_LABELS[me.role] : undefined} actions={<Link to="/browse" className="btn-primary text-sm">Browse books</Link>} />
      <InvitationsBanner />
      <LibraryBanner />
      <div className="grid gap-4 sm:grid-cols-3 mb-8">
        <StatCard label="Books in my library" value={books.data?.length ?? '—'} icon={<BookOpen size={18} />} />
        <StatCard label="Reading sessions" value={history.data?.length ?? '—'} icon={<Clock size={18} />} />
        <StatCard label="Minutes read" value={history.data ? minutes : '—'} icon={<BookMarked size={18} />} />
      </div>
      <Card title="Continue reading" actions={<Link to="/dashboard/reader/library" className="text-sm text-brown-rich">My Library</Link>}>
        <AsyncView state={books} empty={<EmptyState title="Nothing started yet" message={me?.libraryAccess ? 'Pick any book from the catalogue to start reading.' : 'Books you buy appear here.'} action={<Link to="/browse" className="btn-secondary text-sm">Find a book</Link>} />}
          isEmpty={() => inProgress.length === 0}>
          {() => <div className="grid gap-4 md:grid-cols-2">{inProgress.map((b) => <MyBookTile key={b.book.id} item={b} />)}</div>}
        </AsyncView>
      </Card>
      <Recommendations limit={6} />
    </div>
  )
}

function InvitationsBanner() {
  const invites = useAsync(() => meApi.invitations(), [])
  const n = invites.data?.length ?? 0
  if (!n) return null
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-copper-200 bg-white p-4 shadow-soft">
      <p className="text-sm text-charcoal-700"><Mail size={16} className="inline mr-2 text-copper-500" />{n === 1 ? `${invites.data![0].libraryName} invited you to join their library.` : `You have ${n} library invitations.`}</p>
      <Link to="/dashboard/reader/invitations" className="btn-primary text-sm !py-2">Review</Link>
    </div>
  )
}

function Recommendations({ limit }: { limit?: number }) {
  const recs = useAsync(() => meApi.recommendations(), [])
  if (!recs.loading && !recs.error && (recs.data?.length ?? 0) === 0) return null
  return (
    <Card title="Recommended for you" className="mt-6" actions={<Link to="/dashboard/reader/discover" className="text-sm text-gold-700">More</Link>}>
      <AsyncView state={recs}>{(d) => <BookGrid books={limit ? d.slice(0, limit) : d} />}</AsyncView>
    </Card>
  )
}

export function DiscoverPage() {
  const recs = useAsync(() => meApi.recommendations(), [])
  return (
    <div>
      <PageHeader eyebrow="Reading room" title="Recommended for you" subtitle="Based on the languages and genres you read, and what's popular." />
      <AsyncView state={recs} empty={<EmptyState title="Read a little first" message="Recommendations appear once you've started a book." icon={<Sparkles size={30} />} action={<Link to="/browse" className="btn-primary text-sm">Browse books</Link>} />}>
        {(d) => <BookGrid books={d} />}
      </AsyncView>
    </div>
  )
}

export function MyInvitationsPage() {
  const { refreshMe } = useAuth()
  const invites = useAsync(() => meApi.invitations(), [])
  const [busy, setBusy] = useState<string | null>(null)
  const respond = async (id: string, accept: boolean) => {
    setBusy(id)
    try {
      const res = accept ? await meApi.acceptInvitation(id) : await meApi.declineInvitation(id)
      toast.success(res.message || (accept ? 'Invitation accepted.' : 'Invitation declined.'))
      invites.reload()
      if (accept) await refreshMe()
    } catch (e) {
      toast.error(toApiError(e).message)
    } finally {
      setBusy(null)
    }
  }
  return (
    <div>
      <PageHeader eyebrow="Account" title="Library invitations" subtitle="Libraries can invite you to read through their subscription. You decide whether to join." />
      <AsyncView state={invites} empty={<EmptyState title="No invitations" message="When a library invites your email address, it appears here." icon={<Mail size={30} />} />}>
        {(d) => (
          <div className="grid gap-4 md:grid-cols-2">
            {d.map((i) => (
              <Card key={i.id}>
                <p className="eyebrow mb-2">{i.role === 'library_admin' ? 'Librarian invitation' : 'Membership invitation'}</p>
                <h2 className="font-display text-2xl text-brown-dark">{i.libraryName}</h2>
                <p className="mt-2 text-sm text-charcoal-600">{i.role === 'library_admin'
                  ? 'You are invited to manage this library on Amagoso: members, subscription and reports.'
                  : 'Join to read the library collection while its subscription is active. Your own purchases stay yours.'}</p>
                <p className="mt-2 text-xs text-charcoal-400">Expires {date(i.expiresAt)}</p>
                <div className="mt-5 flex gap-2">
                  <Button loading={busy === i.id} onClick={() => respond(i.id, true)}>Accept</Button>
                  <Button variant="ghost" disabled={busy === i.id} onClick={() => respond(i.id, false)}>Decline</Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </AsyncView>
    </div>
  )
}

export function MyLibraryPage() {
  const books = useAsync(() => meApi.library(), [])
  const [filter, setFilter] = useState<'all' | 'purchase' | 'library'>('all')
  return (
    <div>
      <PageHeader title="My Library" subtitle="Books you own and books you've started through your library." />
      <LibraryBanner />
      <div className="flex gap-2 mb-5" role="tablist">
        {(['all', 'purchase', 'library'] as const).map((f) => (
          <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)} className={`rounded-full px-4 py-1.5 text-sm border ${filter === f ? 'bg-brown-dark text-white border-brown-dark' : 'bg-white text-charcoal-600 border-brown-border'}`}>
            {f === 'all' ? 'All' : f === 'purchase' ? 'Purchased' : 'Through my library'}
          </button>
        ))}
      </div>
      <AsyncView state={books} empty={<EmptyState title="Your library is empty" message="Buy a book or ask your library for access to start reading." action={<Link to="/browse" className="btn-primary text-sm">Browse books</Link>} />}
        isEmpty={(d) => d.filter((b) => filter === 'all' || b.via === filter).length === 0}>
        {(d) => <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{d.filter((b) => filter === 'all' || b.via === filter).map((b) => <MyBookTile key={b.book.id} item={b} />)}</div>}
      </AsyncView>
    </div>
  )
}

export function HistoryPage() {
  const history = useAsync(() => meApi.history(), [])
  return (
    <div>
      <PageHeader title="Reading history" subtitle="Your recent reading sessions." />
      <AsyncView state={history} empty={<EmptyState title="No reading sessions yet" icon={<Clock size={32} />} />}>
        {(d) => (
          <Table head={['Book', 'Started', 'Time read', 'Status', '']}>
            {d.map((h) => (
              <tr key={h.id}>
                <Td className="font-medium text-brown-dark">{h.bookTitle}</Td>
                <Td>{dateTime(h.startedAt)}</Td>
                <Td>{duration(h.durationSeconds)}</Td>
                <Td>{h.completed ? <Badge value="active" label="Finished" /> : <Badge value="pending" label="In progress" />}</Td>
                <Td><Link to={`/read/${h.bookId}`} className="text-brown-rich text-sm">Open</Link></Td>
              </tr>
            ))}
          </Table>
        )}
      </AsyncView>
    </div>
  )
}

export function BookmarksPage() {
  const bookmarks = useAsync(() => meApi.bookmarks(), [])
  const [removing, setRemoving] = useState<string | null>(null)
  return (
    <div>
      <PageHeader title="Bookmarks" subtitle="Pages you saved while reading." />
      <AsyncView state={bookmarks} empty={<EmptyState title="No bookmarks yet" message="Use the bookmark button while reading to save a page." icon={<BookMarked size={32} />} />}>
        {(d) => (
          <Table head={['Book', 'Page', 'Note', 'Saved', '']}>
            {d.map((b) => (
              <tr key={b.id}>
                <Td className="font-medium text-brown-dark">{b.bookTitle}</Td>
                <Td>{b.pageNumber ?? '—'}</Td>
                <Td className="max-w-xs truncate text-charcoal-500">{b.note || '—'}</Td>
                <Td>{date(b.createdAt)}</Td>
                <Td className="whitespace-nowrap text-right">
                  <Link to={`/read/${b.bookId}${b.pageNumber ? `?page=${b.pageNumber}` : ''}`} className="text-brown-rich text-sm mr-3">Open</Link>
                  <button onClick={() => setRemoving(b.id)} className="text-charcoal-400 hover:text-red-700" aria-label={`Remove bookmark on ${b.bookTitle}`}><Trash2 size={15} /></button>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </AsyncView>
      <ConfirmDialog open={!!removing} title="Remove bookmark?" message="This bookmark will be deleted." confirmLabel="Remove" danger onClose={() => setRemoving(null)}
        onConfirm={async () => {
          try { await meApi.deleteBookmark(removing!) } catch (e) { throw toApiError(e) }
          bookmarks.setData((prev) => prev?.filter((x) => x.id !== removing))
          toast.success('Bookmark removed.')
        }} />
    </div>
  )
}

export function PurchasesPage() {
  const purchases = useAsync(() => meApi.purchases(), [])
  const receipts = useAsync(() => meApi.receipts(), [])
  const [open, setOpen] = useState<Receipt | null>(null)
  return (
    <div>
      <PageHeader eyebrow="Account" title="Purchases & receipts" subtitle="Every payment attempt, and a receipt for each successful one." />
      <Card title="Receipts" className="mb-6">
        <AsyncView state={receipts} empty={<p className="text-sm text-charcoal-500">Receipts appear here once a payment is confirmed.</p>}>
          {(d) => (
            <ul className="divide-y divide-sand/70">
              {d.map((r) => (
                <li key={r.paymentId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div><p className="text-sm text-brown-dark">{r.description}</p><p className="text-xs text-charcoal-500">{r.invoiceNumber ?? r.reference} · {date(r.paidAt ?? r.createdAt)}</p></div>
                  <div className="flex items-center gap-3"><span className="text-sm font-semibold">{money(r.amount, r.currency)}</span><Button size="sm" variant="secondary" onClick={() => setOpen(r)}><ReceiptIcon size={14} /> View</Button></div>
                </li>
              ))}
            </ul>
          )}
        </AsyncView>
      </Card>
      <ReceiptModal receipt={open} onClose={() => setOpen(null)} />
      <h2 className="font-display text-xl text-brown-dark mb-3">All payment attempts</h2>
      <AsyncView state={purchases} empty={<EmptyState title="No purchases yet" icon={<ShoppingBag size={32} />} action={<Link to="/browse" className="btn-secondary text-sm">Browse books</Link>} />}>
        {(d) => (
          <Table head={['Item', 'Reference', 'Amount', 'Status', 'Date']}>
            {d.map((p) => (
              <tr key={p.paymentId}>
                <Td className="font-medium text-brown-dark">{p.bookTitle ?? 'Library subscription'}</Td>
                <Td className="font-mono text-xs">{p.reference}</Td>
                <Td>{money(p.amount, p.currency)}</Td>
                <Td><Badge value={p.status} /></Td>
                <Td>{date(p.paidAt ?? p.createdAt)}</Td>
              </tr>
            ))}
          </Table>
        )}
      </AsyncView>
    </div>
  )
}

export function NotificationsPage() {
  const notes = useAsync(() => meApi.notifications(), [])
  const markAll = async () => {
    try {
      await meApi.markRead()
      notes.setData((prev) => prev?.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })))
    } catch (e) {
      toast.error(toApiError(e).message)
    }
  }
  return (
    <div>
      <PageHeader title="Notifications" actions={notes.data?.some((n) => !n.readAt) ? <Button variant="secondary" size="sm" onClick={markAll}>Mark all as read</Button> : undefined} />
      <AsyncView state={notes} empty={<EmptyState title="You're all caught up" icon={<Bell size={32} />} />}>
        {(d) => (
          <ul className="space-y-2">
            {d.map((n) => (
              <li key={n.id} className={`rounded-xl border p-4 ${n.readAt ? 'border-brown-border/50 bg-white' : 'border-gold-200 bg-gold-50'}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-brown-dark text-sm">{n.title}</p>
                    {n.body && <p className="text-sm text-charcoal-600 mt-0.5">{n.body}</p>}
                    {n.link && <Link to={n.link} className="text-xs text-brown-rich underline mt-1 inline-block">Open</Link>}
                  </div>
                  <span className="text-xs text-charcoal-400 whitespace-nowrap">{dateTime(n.createdAt)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </AsyncView>
    </div>
  )
}

export function AccountSettingsPage() {
  const { me, refreshMe } = useAuth()
  const [profile, setProfile] = useState({ firstName: me?.firstName ?? '', lastName: me?.lastName ?? '', phone: me?.phone ?? '' })
  const [saving, setSaving] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [pw, setPw] = useState({ password: '', confirm: '' })
  const [pwBusy, setPwBusy] = useState(false)
  const [pwError, setPwError] = useState<string | null>(null)

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setProfileError(null)
    try {
      await meApi.updateProfile({ firstName: profile.firstName || null, lastName: profile.lastName || null, phone: profile.phone || null })
      await refreshMe()
      toast.success('Profile updated.')
    } catch (err) {
      setProfileError(toApiError(err).message)
    } finally {
      setSaving(false)
    }
  }

  const changePassword = async (e: FormEvent) => {
    e.preventDefault()
    const problem = passwordProblem(pw.password)
    if (problem) return setPwError(problem)
    if (pw.password !== pw.confirm) return setPwError('The passwords do not match.')
    setPwBusy(true)
    setPwError(null)
    try {
      const { error } = await supabase.auth.updateUser({ password: pw.password })
      if (error) throw new Error(authErrorMessage(error))
      setPw({ password: '', confirm: '' })
      toast.success('Password changed.')
    } catch (err) {
      setPwError((err as Error).message)
    } finally {
      setPwBusy(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto">
      <PageHeader title="Account settings" />
      <div className="space-y-6">
        <Card title="Profile">
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="First name">{(id) => <Input id={id} value={profile.firstName} maxLength={80} onChange={(e) => setProfile({ ...profile, firstName: e.target.value })} />}</Field>
              <Field label="Last name">{(id) => <Input id={id} value={profile.lastName} maxLength={80} onChange={(e) => setProfile({ ...profile, lastName: e.target.value })} />}</Field>
            </div>
            <Field label="Phone">{(id) => <Input id={id} value={profile.phone} maxLength={30} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />}</Field>
            <Field label="Email" hint="Contact support to change your sign-in email.">{(id) => <Input id={id} value={me?.email ?? ''} disabled />}</Field>
            <FormError message={profileError} />
            <Button type="submit" loading={saving}>Save profile</Button>
          </form>
        </Card>
        <Card title="Change password">
          <form onSubmit={changePassword} className="space-y-4">
            <Field label="New password" hint="At least 8 characters, letters and numbers.">{(id) => <Input id={id} type="password" autoComplete="new-password" value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} />}</Field>
            <Field label="Confirm new password">{(id) => <Input id={id} type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />}</Field>
            <FormError message={pwError} />
            <Button type="submit" loading={pwBusy} disabled={!pw.password}>Change password</Button>
          </form>
        </Card>
        <Card title="Access">
          <dl className="grid gap-3 sm:grid-cols-2 text-sm">
            <div><dt className="text-charcoal-400">Role</dt><dd className="text-charcoal-700">{me ? ROLE_LABELS[me.role] : '—'}</dd></div>
            <div><dt className="text-charcoal-400">Library</dt><dd className="text-charcoal-700">{me?.libraryAccess?.libraryName ?? 'None'}</dd></div>
          </dl>
        </Card>
      </div>
    </div>
  )
}

export function ReceiptModal({ receipt, onClose }: { receipt: Receipt | null; onClose: () => void }) {
  return (
    <Modal open={!!receipt} onClose={onClose} title="Receipt" footer={<Button variant="secondary" onClick={() => window.print()}>Print</Button>}>
      {receipt && (
        <div className="text-sm space-y-4">
          <div className="flex items-start justify-between">
            <img src="/AMBLogo.png" alt="Amagoso Books" className="h-8" />
            <div className="text-right"><p className="font-mono text-xs">{receipt.invoiceNumber ?? receipt.reference}</p><p className="text-xs text-charcoal-500">{dateTime(receipt.paidAt ?? receipt.createdAt)}</p></div>
          </div>
          <div className="border-y border-sand py-3 space-y-1">
            <p><span className="text-charcoal-500">Billed to:</span> {receipt.billedTo}{receipt.libraryName ? ` (${receipt.libraryName})` : ''}</p>
            <p><span className="text-charcoal-500">Item:</span> {receipt.description}</p>
            <p><span className="text-charcoal-500">Payment reference:</span> <span className="font-mono text-xs">{receipt.reference}</span></p>
            <p><span className="text-charcoal-500">Method:</span> {receipt.provider ?? '—'}</p>
          </div>
          <div className="flex items-center justify-between"><span className="font-semibold">Total paid</span><span className="font-display text-2xl text-brown-dark">{money(receipt.amount, receipt.currency)}</span></div>
          <p className="text-xs text-charcoal-400">Status: {receipt.status}. Keep this receipt for your records.</p>
        </div>
      )}
    </Modal>
  )
}

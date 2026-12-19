import Link from 'next/link'
import { ArrowUpRight, BookOpen, Building2, CircleUserRound, Gauge, LibraryBig, TrendingUp } from 'lucide-react'
import { getAdminOverview, requireAdminAccess } from '@/lib/admin'

function formatMetric(value: number | null, fallback = 'No data yet') {
  if (value === null || value === undefined) {
    return fallback
  }

  return value.toLocaleString('en-ZA')
}

export default async function AdminOverviewPage() {
  await requireAdminAccess()
  const stats = await getAdminOverview()

  const statCards = [
    { label: 'Total Books', value: formatMetric(stats.totalBooks), icon: BookOpen, accent: 'bg-[#d4af37]' },
    { label: 'Published Books', value: formatMetric(stats.publishedBooks), icon: TrendingUp, accent: 'bg-[#2b5d50]' },
    { label: 'Active Libraries', value: formatMetric(stats.activeLibraries), icon: Building2, accent: 'bg-[#4b3a2f]' },
    { label: 'Active Readers', value: formatMetric(stats.activeReaders), icon: CircleUserRound, accent: 'bg-[#4f5d45]' },
    { label: 'Active Subscriptions', value: formatMetric(stats.activeSubscriptions), icon: Gauge, accent: 'bg-[#7a5c36]' },
    { label: 'Reading Sessions', value: formatMetric(stats.readingSessions), icon: LibraryBig, accent: 'bg-[#6a4b3d]' },
  ]

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-[#e9e1d6] bg-[#fffdf9] p-6 shadow-[0_10px_28px_rgba(30,26,23,0.04)]">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="text-xs uppercase tracking-[0.22em] text-[#7a6b59]">Overview</div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1d1a17]">Good evening, Admin</h1>
            <p className="mt-2 max-w-2xl text-sm text-[#665b50]">Here&apos;s what&apos;s happening across Amagoso Books.</p>
          </div>
          <Link
            href="/admin/books/new"
            className="inline-flex items-center gap-2 rounded-xl bg-[#1d1a17] px-4 py-2 text-sm font-medium text-[#f7f5f1] transition hover:bg-[#2d2825]"
          >
            Add book
            <ArrowUpRight size={16} />
          </Link>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {statCards.map(({ label, value, icon: Icon, accent }) => (
          <div key={label} className="rounded-[24px] border border-[#e9e1d6] bg-white p-5 shadow-[0_8px_24px_rgba(30,26,23,0.04)]">
            <div className="mb-4 flex items-center justify-between">
              <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${accent} text-[#f7f5f1]`}>
                <Icon size={18} />
              </div>
              <span className="text-[11px] uppercase tracking-[0.18em] text-[#7a6b59]">Live</span>
            </div>
            <div className="text-3xl font-semibold tracking-tight text-[#1d1a17]">{value}</div>
            <div className="mt-2 text-sm text-[#665b50]">{label}</div>
          </div>
        ))}
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="rounded-[28px] border border-[#e9e1d6] bg-white p-5 shadow-[0_8px_24px_rgba(30,26,23,0.04)]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[#1d1a17]">Catalogue overview</h2>
            <span className="text-xs uppercase tracking-[0.18em] text-[#7a6b59]">Books</span>
          </div>

          <div className="flex h-52 items-end gap-3 rounded-2xl bg-[#f7f5f1] p-4">
            {[38, 52, 41, 72, 64, 88, 74].map((height, index) => (
              <div key={index} className="flex flex-1 flex-col items-center gap-2">
                <div
                  className="w-full rounded-t-xl bg-[#d4af37]"
                  style={{ height: `${height}%` }}
                />
                <span className="text-[10px] uppercase tracking-[0.14em] text-[#7a6b59]">
                  {['M', 'T', 'W', 'T', 'F', 'S', 'S'][index]}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[28px] border border-[#e9e1d6] bg-white p-5 shadow-[0_8px_24px_rgba(30,26,23,0.04)]">
          <h2 className="mb-4 text-lg font-semibold text-[#1d1a17]">Recent activity</h2>
          <div className="space-y-4">
            {[
              'New book published: Things Fall Apart',
              'Library activated: Durban Community Library',
              'Support ticket moved to in progress',
              'Subscription renewed: Standard Library plan',
            ].map((item) => (
              <div key={item} className="flex items-start gap-3 rounded-2xl bg-[#f7f5f1] p-3">
                <div className="mt-1 h-2.5 w-2.5 rounded-full bg-[#d4af37]" />
                <div className="text-sm text-[#2b2725]">{item}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}

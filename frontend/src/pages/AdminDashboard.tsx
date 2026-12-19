import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { BarChart2, Users, BookOpen, Building2, ScrollText, DollarSign, TrendingUp, Globe, Menu, Settings, Bell, Languages, LayoutGrid, LifeBuoy, ReceiptText } from 'lucide-react'
import { useAuthStore, dashboardPathForRole } from '../store/authStore'
import { useBooksStore } from '../store/booksStore'
import { LIBRARIES } from '../data/seed'
import DashboardSidebar from '../components/dashboard/DashboardSidebar'
import StatCard from '../components/dashboard/StatCard'

const NAV = [
  { icon: BarChart2, label: 'Dashboard', path: '/dashboard/admin' },
  { icon: Building2, label: 'Libraries', path: '/dashboard/admin/libraries' },
  { icon: Users, label: 'Users', path: '/dashboard/admin/users' },
  { icon: BookOpen, label: 'Books', path: '/dashboard/admin/books' },
  { icon: LayoutGrid, label: 'Collections', path: '/dashboard/admin/collections' },
  { icon: Languages, label: 'Languages', path: '/dashboard/admin/languages' },
  { icon: ScrollText, label: 'Genres', path: '/dashboard/admin/genres' },
  { icon: ReceiptText, label: 'Licensing', path: '/dashboard/admin/licensing' },
  { icon: DollarSign, label: 'Subscriptions', path: '/dashboard/admin/subscriptions' },
  { icon: Globe, label: 'Payments', path: '/dashboard/admin/payments' },
  { icon: TrendingUp, label: 'Analytics', path: '/dashboard/admin/analytics' },
  { icon: LifeBuoy, label: 'Support', path: '/dashboard/admin/support' },
  { icon: Settings, label: 'Staff', path: '/dashboard/admin/staff' },
  { icon: Settings, label: 'Audit Logs', path: '/dashboard/admin/audit-logs', superAdminOnly: true },
  { icon: Settings, label: 'Settings', path: '/dashboard/admin/settings', superAdminOnly: true },
]

const REVENUE_MONTHS = [
  { month: 'Nov', value: 28 },
  { month: 'Dec', value: 35 },
  { month: 'Jan', value: 42 },
  { month: 'Feb', value: 38 },
  { month: 'Mar', value: 55 },
  { month: 'Apr', value: 61 },
  { month: 'May', value: 48 },
]

export default function AdminDashboard() {
  const { user, isAuthenticated } = useAuthStore()
  const { books } = useBooksStore()
  const [mobileOpen, setMobileOpen] = useState(false)

  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (user?.role !== 'amagoso_staff' && user?.role !== 'amagoso_super_admin') return <Navigate to={dashboardPathForRole(user!.role)} replace />

  const isSuperAdmin = user?.role === 'amagoso_super_admin'
  const visibleNav = NAV.filter((item) => !item.superAdminOnly || isSuperAdmin)

  const maxRev = Math.max(...REVENUE_MONTHS.map((m) => m.value))

  return (
    <div className="flex min-h-screen bg-charcoal-50">
      <DashboardSidebar navItems={visibleNav} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />

      <main className="flex-1 overflow-y-auto">
        {/* Top bar */}
        <div className="bg-white border-b border-charcoal-100 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="md:hidden text-charcoal-400"><Menu size={20} /></button>
            <div>
              <h1 className="font-display font-bold text-charcoal text-lg leading-tight">Admin Dashboard</h1>
              <p className="text-charcoal-400 text-xs font-sans">AMAGOSO HOLDINGS Platform Overview</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button className="relative text-charcoal-400 hover:text-charcoal">
              <Bell size={18} />
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-white text-xs flex items-center justify-center font-sans">3</span>
            </button>
            <div className="w-8 h-8 bg-gold rounded-full flex items-center justify-center text-charcoal font-bold text-sm font-sans">
              {user?.name[0]}
            </div>
          </div>
        </div>

        <div className="p-6 space-y-8">
          {/* Platform stats */}
          <div>
            <h2 className="font-display font-bold text-charcoal text-base mb-4">Platform Statistics</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard icon={Users} label="Total Users" value="18,742" sub="+324 this week" index={0} accent />
              <StatCard icon={Building2} label="Partner Libraries" value={LIBRARIES.length} sub="8 provinces" index={1} />
              <StatCard icon={BookOpen} label="Books in System" value={books.length} sub="2,400+ target" index={2} />
              <StatCard icon={Globe} label="Languages Active" value="11" sub="All official SA" index={3} />
            </div>
          </div>

          {/* Revenue + activity */}
          <div className="grid md:grid-cols-2 gap-6">
            {/* Revenue chart */}
            <section className="bg-white rounded-xl border border-charcoal-100 overflow-hidden">
              <div className="px-5 py-4 border-b border-charcoal-100 flex items-center justify-between">
                <h2 className="font-display font-bold text-charcoal text-base">Monthly Revenue (ZAR '000)</h2>
                <span className="text-green-600 text-xs font-sans font-semibold flex items-center gap-1">
                  <TrendingUp size={12} /> +18% MoM
                </span>
              </div>
              <div className="p-5">
                <div className="flex items-end gap-3 h-36">
                  {REVENUE_MONTHS.map((m, i) => (
                    <div key={m.month} className="flex-1 flex flex-col items-center gap-1">
                      <span className="text-xs text-charcoal-400 font-sans">R{m.value}k</span>
                      <motion.div
                        initial={{ height: 0 }} animate={{ height: `${(m.value / maxRev) * 100}%` }}
                        transition={{ delay: i * 0.07, duration: 0.6 }}
                        className={`w-full rounded-t-md ${i === REVENUE_MONTHS.length - 1 ? 'bg-gold/60' : 'bg-gold'}`}
                        style={{ minHeight: 4 }}
                      />
                      <span className="text-xs text-charcoal-400 font-sans">{m.month}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-4 pt-4 border-t border-charcoal-100 grid grid-cols-3 gap-3">
                  <div className="text-center">
                    <div className="font-display font-bold text-charcoal text-lg">R307k</div>
                    <div className="text-charcoal-400 text-xs font-sans">YTD Revenue</div>
                  </div>
                  <div className="text-center border-x border-charcoal-100">
                    <div className="font-display font-bold text-charcoal text-lg">R48k</div>
                    <div className="text-charcoal-400 text-xs font-sans">This Month</div>
                  </div>
                  <div className="text-center">
                    <div className="font-display font-bold text-charcoal text-lg">R72k</div>
                    <div className="text-charcoal-400 text-xs font-sans">Next Month Target</div>
                  </div>
                </div>
              </div>
            </section>

            {/* User breakdown */}
            <section className="bg-white rounded-xl border border-charcoal-100 overflow-hidden">
              <div className="px-5 py-4 border-b border-charcoal-100">
                <h2 className="font-display font-bold text-charcoal text-base">User Breakdown</h2>
              </div>
              <div className="p-5 space-y-4">
                {[
                  { label: 'Public Library Members', count: '12,450', pct: 66, color: 'bg-gold' },
                  { label: 'University Students', count: '4,230', pct: 23, color: 'bg-blue-400' },
                  { label: 'School Learners', count: '1,620', pct: 9, color: 'bg-green-400' },
                  { label: 'Independent Readers', count: '442', pct: 2, color: 'bg-purple-400' },
                ].map(({ label, count, pct, color }) => (
                  <div key={label}>
                    <div className="flex justify-between mb-1.5">
                      <span className="text-charcoal-600 font-sans text-xs">{label}</span>
                      <span className="text-charcoal font-sans font-semibold text-xs">{count}</span>
                    </div>
                    <div className="h-2 bg-charcoal-50 rounded-full overflow-hidden">
                      <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, delay: 0.2 }}
                        className={`h-full ${color} rounded-full`} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Library management table */}
          <section className="bg-white rounded-xl border border-charcoal-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-charcoal-100 flex items-center justify-between">
              <h2 className="font-display font-bold text-charcoal text-base">Partner Libraries</h2>
              <button className="btn-primary text-xs py-1.5 px-4">Add Library</button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm font-sans">
                <thead>
                  <tr className="border-b border-charcoal-100 bg-charcoal-50">
                    {['Library', 'Province', 'Type', 'Members', 'Status', 'Actions'].map((h) => (
                      <th key={h} className="px-5 py-3 text-left text-xs font-semibold text-charcoal-500 uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-charcoal-50">
                  {LIBRARIES.map((lib) => (
                    <tr key={lib.id} className="hover:bg-charcoal-50 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-charcoal text-sm">{lib.name}</div>
                        <div className="text-charcoal-400 text-xs">{lib.contact}</div>
                      </td>
                      <td className="px-5 py-3.5 text-charcoal-500 text-xs">{lib.province}</td>
                      <td className="px-5 py-3.5">
                        <span className="bg-charcoal-100 text-charcoal-600 text-xs px-2 py-0.5 rounded-full">{lib.type}</span>
                      </td>
                      <td className="px-5 py-3.5 text-charcoal-600 text-xs font-semibold">{lib.memberCount.toLocaleString()}</td>
                      <td className="px-5 py-3.5">
                        <span className="flex items-center gap-1.5 text-green-600 text-xs font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-green-500" /> Active
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <button className="text-gold text-xs font-semibold hover:underline">Manage</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Content moderation */}
          <section className="bg-white rounded-xl border border-charcoal-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-charcoal-100">
              <h2 className="font-display font-bold text-charcoal text-base">Pending Content Review</h2>
            </div>
            <div className="divide-y divide-charcoal-50">
              {[
                { title: 'Impilo Yabantu: A Zulu Health Guide', author: 'Dr. S. Mkhize', lang: 'isiZulu', submitted: '2 days ago', status: 'pending' },
                { title: 'Stories of the Vaal River', author: 'Kgomotso Sithole', lang: 'Sesotho', submitted: '4 days ago', status: 'review' },
                { title: 'Ku Basa: The Art of Reading', author: 'Ntsakisi Chauke', lang: 'Xitsonga', submitted: '1 week ago', status: 'pending' },
              ].map((item, i) => (
                <div key={i} className="px-5 py-4 flex items-center gap-4">
                  <div className="flex-1">
                    <p className="font-sans font-medium text-charcoal text-sm">{item.title}</p>
                    <p className="text-charcoal-400 text-xs font-sans">{item.author} · {item.lang} · Submitted {item.submitted}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-sans font-semibold px-2 py-0.5 rounded-full ${
                      item.status === 'pending' ? 'bg-orange-50 text-orange-600' : 'bg-blue-50 text-blue-600'
                    }`}>
                      {item.status}
                    </span>
                    <button className="text-green-600 text-xs font-semibold hover:underline">Approve</button>
                    <button className="text-red-500 text-xs font-semibold hover:underline">Reject</button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}

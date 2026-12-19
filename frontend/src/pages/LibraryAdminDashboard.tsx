import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Users, BarChart2, Settings, Menu, TrendingUp, Clock, CheckCircle2, AlertCircle, CreditCard, CircleDollarSign, LifeBuoy } from 'lucide-react'
import { useAuthStore, dashboardPathForRole } from '../store/authStore'
import { useBooksStore } from '../store/booksStore'
import DashboardSidebar from '../components/dashboard/DashboardSidebar'
import StatCard from '../components/dashboard/StatCard'

const NAV = [
  { icon: BarChart2, label: 'Dashboard', path: '/dashboard/library-admin' },
  { icon: Users, label: 'Users', path: '/dashboard/library-admin/users' },
  { icon: CreditCard, label: 'Subscription', path: '/dashboard/library-admin/subscription' },
  { icon: CircleDollarSign, label: 'Billing', path: '/dashboard/library-admin/billing' },
  { icon: TrendingUp, label: 'Usage', path: '/dashboard/library-admin/usage' },
  { icon: LifeBuoy, label: 'Support', path: '/dashboard/library-admin/support' },
  { icon: Settings, label: 'Settings', path: '/dashboard/library-admin/settings' },
]

const RECENT_ACTIVITY = [
  { icon: CheckCircle2, color: 'text-green-500', msg: 'New reader registered: Thabo Mokoena', time: '2 min ago' },
  { icon: Users, color: 'text-gold', msg: 'New library account activated', time: '15 min ago' },
  { icon: CircleDollarSign, color: 'text-blue-500', msg: 'Monthly invoice generated', time: '1 hour ago' },
  { icon: Users, color: 'text-purple-500', msg: 'Reader account renewed: Nomsa Dlamini', time: '3 hours ago' },
  { icon: AlertCircle, color: 'text-orange-500', msg: 'Support ticket awaiting response', time: '5 hours ago' },
]

const ACTIVE_LOANS = [
  { title: 'Izinganekwane: Tales from the Zulu Heartland', reader: 'Sipho Ndlovu', due: '22 May 2026', overdue: false },
  { title: 'Umthombo Wezibongo', reader: 'Lerato Molefe', due: '18 May 2026', overdue: false },
  { title: 'Vhu Ḽa Vhathu', reader: 'Zanele Mokoena', due: '10 May 2026', overdue: true },
  { title: 'Maatla a Basadi', reader: 'Bongani Dube', due: '25 May 2026', overdue: false },
]

export default function LibraryAdminDashboard() {
  const { user, isAuthenticated } = useAuthStore()
  const { books } = useBooksStore()
  const [mobileOpen, setMobileOpen] = useState(false)

  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (user?.role !== 'library_admin') return <Navigate to={dashboardPathForRole(user!.role)} replace />

  return (
    <div className="flex min-h-screen bg-charcoal-50">
      <DashboardSidebar navItems={NAV} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />

      <main className="flex-1 overflow-y-auto">
        <div className="bg-white border-b border-charcoal-100 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="md:hidden text-charcoal-400">
              <Menu size={20} />
            </button>
            <div>
              <h1 className="font-display font-bold text-charcoal text-lg leading-tight">Library Admin Dashboard</h1>
              <p className="text-charcoal-400 text-xs font-sans">{user?.institution || 'Library Management'}</p>
            </div>
          </div>
          <Link to="/dashboard/library-admin/users" className="btn-primary text-xs py-2 px-4">Manage Users</Link>
        </div>

        <div className="p-6 space-y-8">
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard icon={Users} label="Total Library Users" value="1,240" index={0} accent />
            <StatCard icon={Users} label="Active Readers" value="284" index={1} />
            <StatCard icon={TrendingUp} label="Loans This Month" value="47" sub="+12% from last month" index={2} />
            <StatCard icon={Clock} label="Subscription Renewal" value="24 days" sub="Institutional plan" index={3} />
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {/* Active loans */}
            <section className="bg-white rounded-xl border border-charcoal-100 overflow-hidden">
              <div className="px-5 py-4 border-b border-charcoal-100 flex items-center justify-between">
                <h2 className="font-display font-bold text-charcoal text-base">Active Loans</h2>
                <span className="text-gold text-xs font-sans font-semibold">View all →</span>
              </div>
              <div className="divide-y divide-charcoal-50">
                {ACTIVE_LOANS.map((loan, i) => (
                  <motion.div key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.06 }}
                    className="px-5 py-3.5 flex items-start gap-3">
                    <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${loan.overdue ? 'bg-red-400' : 'bg-green-400'}`} />
                    <div className="flex-1 overflow-hidden">
                      <p className="font-sans font-medium text-charcoal text-sm line-clamp-1">{loan.title}</p>
                      <p className="text-charcoal-400 text-xs font-sans">{loan.reader}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className={`text-xs font-sans font-semibold ${loan.overdue ? 'text-red-500' : 'text-charcoal-500'}`}>
                        Due: {loan.due}
                      </p>
                      {loan.overdue && <p className="text-red-400 text-xs font-sans">OVERDUE</p>}
                    </div>
                  </motion.div>
                ))}
              </div>
            </section>

            {/* Recent activity */}
            <section className="bg-white rounded-xl border border-charcoal-100 overflow-hidden">
              <div className="px-5 py-4 border-b border-charcoal-100">
                <h2 className="font-display font-bold text-charcoal text-base">Recent Activity</h2>
              </div>
              <div className="divide-y divide-charcoal-50">
                {RECENT_ACTIVITY.map((act, i) => (
                  <motion.div key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.06 }}
                    className="px-5 py-3.5 flex items-start gap-3">
                    <act.icon size={16} className={`${act.color} mt-0.5 shrink-0`} />
                    <div className="flex-1">
                      <p className="text-charcoal font-sans text-sm">{act.msg}</p>
                      <p className="text-charcoal-400 text-xs font-sans">{act.time}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </section>
          </div>

          {/* Collection overview */}
          <section className="bg-white rounded-xl border border-charcoal-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-charcoal-100 flex items-center justify-between">
              <h2 className="font-display font-bold text-charcoal text-base">Collection by Language</h2>
              <Link to="/browse" className="text-gold text-xs font-sans font-semibold hover:underline">Browse all →</Link>
            </div>
            <div className="p-5">
              <div className="space-y-3">
                {[
                  { lang: 'isiZulu', count: 5, pct: 80 },
                  { lang: 'isiXhosa', count: 3, pct: 48 },
                  { lang: 'Afrikaans', count: 2, pct: 32 },
                  { lang: 'English', count: 3, pct: 48 },
                  { lang: 'Sesotho', count: 2, pct: 32 },
                  { lang: 'Setswana', count: 3, pct: 48 },
                ].map(({ lang, count, pct }) => (
                  <div key={lang} className="flex items-center gap-3">
                    <div className="w-20 text-xs font-sans text-charcoal-500 shrink-0">{lang}</div>
                    <div className="flex-1 h-2 bg-charcoal-50 rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, delay: 0.2 }}
                        className="h-full bg-gold rounded-full"
                      />
                    </div>
                    <div className="w-6 text-xs font-sans text-charcoal-400 text-right">{count}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Support and Billing Summary */}
          <section className="bg-white rounded-xl border border-charcoal-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-charcoal-100">
              <h2 className="font-display font-bold text-charcoal text-base">Subscription & Support</h2>
            </div>
            <div className="p-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="border border-brown-border rounded-xl p-4">
                  <p className="text-charcoal-500 text-xs font-sans mb-1">Plan</p>
                  <p className="font-display text-charcoal text-lg">Institutional</p>
                  <p className="text-charcoal-400 text-xs font-sans mt-2">Licensed users: 1500</p>
                </div>
                <div className="border border-brown-border rounded-xl p-4">
                  <p className="text-charcoal-500 text-xs font-sans mb-1">Support</p>
                  <p className="font-display text-charcoal text-lg">2 open tickets</p>
                  <p className="text-charcoal-400 text-xs font-sans mt-2">Last update: 3 hours ago</p>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}

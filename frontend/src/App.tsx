import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { useAuth } from '@/store/auth'
import { can, canAny, isEmployee, isLibraryAdmin, isOperations, isStaff, isSuperAdmin } from '@/lib/roles'
import { DashboardIndex, DashboardLayout, PublicLayout, RequireAuth, RequireRole } from '@/components/layout'
import { Spinner, Toaster } from '@/components/ui'
import HomePage from '@/pages/public/HomePage'
import BrowsePage from '@/pages/public/BrowsePage'
import BookDetailsPage from '@/pages/public/BookDetailsPage'
import { AboutPage, ContactPage, GenresPage, LanguagesPage, LibrariesPage, NotFoundPage, PricingPage } from '@/pages/public/InfoPages'
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage, VerifyMfaPage } from '@/pages/auth/AuthPages'
import { CheckoutResultPage, DevCheckoutPage } from '@/pages/CheckoutPages'
import type { Me } from '@/lib/types'

const ReadPage = lazy(() => import('@/pages/ReadPage'))
const reader = () => import('@/pages/reader/ReaderPages')
const ReaderOverview = lazy(() => reader().then((m) => ({ default: m.ReaderOverview })))
const MyLibraryPage = lazy(() => reader().then((m) => ({ default: m.MyLibraryPage })))
const HistoryPage = lazy(() => reader().then((m) => ({ default: m.HistoryPage })))
const BookmarksPage = lazy(() => reader().then((m) => ({ default: m.BookmarksPage })))
const PurchasesPage = lazy(() => reader().then((m) => ({ default: m.PurchasesPage })))
const NotificationsPage = lazy(() => reader().then((m) => ({ default: m.NotificationsPage })))
const AccountSettingsPage = lazy(() => reader().then((m) => ({ default: m.AccountSettingsPage })))
const DiscoverPage = lazy(() => reader().then((m) => ({ default: m.DiscoverPage })))
const MyInvitationsPage = lazy(() => reader().then((m) => ({ default: m.MyInvitationsPage })))

const support = () => import('@/pages/support/SupportPages')
const MyTicketsPage = lazy(() => support().then((m) => ({ default: m.MyTicketsPage })))
const TicketPage = lazy(() => support().then((m) => ({ default: m.TicketPage })))
const SupportDeskPage = lazy(() => support().then((m) => ({ default: m.SupportDeskPage })))

const lib = () => import('@/pages/library-admin/LibraryAdminPages')
const LibraryOverviewPage = lazy(() => lib().then((m) => ({ default: m.LibraryOverviewPage })))
const MembersPage = lazy(() => lib().then((m) => ({ default: m.MembersPage })))
const InvitationsPage = lazy(() => lib().then((m) => ({ default: m.InvitationsPage })))
const SubscriptionPage = lazy(() => lib().then((m) => ({ default: m.SubscriptionPage })))
const ActivityPage = lazy(() => lib().then((m) => ({ default: m.ActivityPage })))
const LibraryReportsPage = lazy(() => lib().then((m) => ({ default: m.LibraryReportsPage })))
const LibraryProfilePage = lazy(() => lib().then((m) => ({ default: m.LibraryProfilePage })))

const ops = () => import('@/pages/operations/OperationsPages')
const OpsOverviewPage = lazy(() => ops().then((m) => ({ default: m.OpsOverviewPage })))
const ApplicationsPage = lazy(() => ops().then((m) => ({ default: m.ApplicationsPage })))
const OpsLibrariesPage = lazy(() => ops().then((m) => ({ default: m.OpsLibrariesPage })))
const OpsLibraryDetailPage = lazy(() => ops().then((m) => ({ default: m.OpsLibraryDetailPage })))
const OpsSubscriptionsPage = lazy(() => ops().then((m) => ({ default: m.OpsSubscriptionsPage })))
const OpsInvoicesPage = lazy(() => ops().then((m) => ({ default: m.OpsInvoicesPage })))
const OpsPaymentsPage = lazy(() => ops().then((m) => ({ default: m.OpsPaymentsPage })))
const OpsRefundsPage = lazy(() => ops().then((m) => ({ default: m.OpsRefundsPage })))
const OpsBillingReportPage = lazy(() => ops().then((m) => ({ default: m.OpsBillingReportPage })))

const books = () => import('@/pages/admin/AdminBooksPages')
const AdminBooksPage = lazy(() => books().then((m) => ({ default: m.AdminBooksPage })))
const AdminBookEditorPage = lazy(() => books().then((m) => ({ default: m.AdminBookEditorPage })))
const cat = () => import('@/pages/admin/AdminCataloguePages')
const LanguagesAdminPage = lazy(() => cat().then((m) => ({ default: m.LanguagesAdminPage })))
const GenresAdminPage = lazy(() => cat().then((m) => ({ default: m.GenresAdminPage })))
const CollectionsAdminPage = lazy(() => cat().then((m) => ({ default: m.CollectionsAdminPage })))
const plat = () => import('@/pages/admin/AdminPlatformPages')
const AdminOverviewPage = lazy(() => plat().then((m) => ({ default: m.AdminOverviewPage })))
const AdminUsersPage = lazy(() => plat().then((m) => ({ default: m.AdminUsersPage })))
const AdminTransactionsPage = lazy(() => plat().then((m) => ({ default: m.AdminTransactionsPage })))
const AdminReportsPage = lazy(() => plat().then((m) => ({ default: m.AdminReportsPage })))
const AdminAuditPage = lazy(() => plat().then((m) => ({ default: m.AdminAuditPage })))
const sa = () => import('@/pages/super-admin/SuperAdminPages')
const SuperAdminOverviewPage = lazy(() => sa().then((m) => ({ default: m.SuperAdminOverviewPage })))
const StaffPage = lazy(() => sa().then((m) => ({ default: m.StaffPage })))
const PlansPage = lazy(() => sa().then((m) => ({ default: m.PlansPage })))
const SettingsPage = lazy(() => sa().then((m) => ({ default: m.SettingsPage })))
const SystemHealthPage = lazy(() => sa().then((m) => ({ default: m.SystemHealthPage })))

// UX guards only — the API authorises every request independently.
const staffPerm = (p: string) => (me: Me) => isStaff(me) && can(me, p)
const opsPerm = (...ps: string[]) => (me: Me) => isOperations(me) && canAny(me, ...ps)
const employeePerm = (...ps: string[]) => (me: Me) => isEmployee(me) && canAny(me, ...ps)

function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}

function Guard({ allow, children }: { allow: (me: Me) => boolean; children: React.ReactNode }) {
  return <RequireRole allow={allow}>{children}</RequireRole>
}

export default function App() {
  const init = useAuth((s) => s.init)
  useEffect(() => init(), [init])

  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <ScrollToTop />
        <Suspense fallback={<Spinner />}>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/browse" element={<BrowsePage />} />
              <Route path="/books/:id" element={<BookDetailsPage />} />
              <Route path="/languages" element={<LanguagesPage />} />
              <Route path="/genres" element={<GenresPage />} />
              <Route path="/libraries" element={<LibrariesPage />} />
              <Route path="/pricing" element={<PricingPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/checkout/result" element={<RequireAuth><CheckoutResultPage /></RequireAuth>} />
              <Route path="/checkout/dev" element={<RequireAuth><DevCheckoutPage /></RequireAuth>} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>

            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/verify" element={<VerifyMfaPage />} />

            <Route path="/read/:bookId" element={<RequireAuth><ReadPage /></RequireAuth>} />

            <Route path="/dashboard" element={<RequireAuth><DashboardLayout /></RequireAuth>}>
              <Route index element={<DashboardIndex />} />
              <Route path="settings" element={<AccountSettingsPage />} />

              <Route path="reader">
                <Route index element={<ReaderOverview />} />
                <Route path="library" element={<MyLibraryPage />} />
                <Route path="history" element={<HistoryPage />} />
                <Route path="bookmarks" element={<BookmarksPage />} />
                <Route path="discover" element={<DiscoverPage />} />
                <Route path="purchases" element={<PurchasesPage />} />
                <Route path="invitations" element={<MyInvitationsPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
              </Route>

              <Route path="support" element={<MyTicketsPage />} />
              <Route path="support/:id" element={<TicketPage />} />
              <Route path="support-desk" element={<Guard allow={employeePerm('support.manage', 'support.content')}><SupportDeskPage /></Guard>} />
              <Route path="support-desk/:id" element={<Guard allow={employeePerm('support.manage', 'support.content')}><TicketPage /></Guard>} />

              <Route path="library-admin" element={<Guard allow={isLibraryAdmin}><OutletWrap /></Guard>}>
                <Route index element={<LibraryOverviewPage />} />
                <Route path="members" element={<MembersPage />} />
                <Route path="invitations" element={<InvitationsPage />} />
                <Route path="subscription" element={<SubscriptionPage />} />
                <Route path="activity" element={<ActivityPage />} />
                <Route path="reports" element={<LibraryReportsPage />} />
                <Route path="profile" element={<LibraryProfilePage />} />
              </Route>

              <Route path="operations" element={<Guard allow={isOperations}><OutletWrap /></Guard>}>
                <Route index element={<Guard allow={opsPerm('libraries.manage')}><OpsOverviewPage /></Guard>} />
                <Route path="applications" element={<Guard allow={opsPerm('libraries.manage')}><ApplicationsPage /></Guard>} />
                <Route path="libraries" element={<Guard allow={opsPerm('libraries.manage', 'reports.view')}><OpsLibrariesPage /></Guard>} />
                <Route path="libraries/:id" element={<Guard allow={opsPerm('libraries.manage', 'reports.view')}><OpsLibraryDetailPage /></Guard>} />
                <Route path="subscriptions" element={<Guard allow={opsPerm('subscriptions.manage')}><OpsSubscriptionsPage /></Guard>} />
                <Route path="invoices" element={<Guard allow={opsPerm('billing.manage')}><OpsInvoicesPage /></Guard>} />
                <Route path="payments" element={<Guard allow={opsPerm('billing.manage', 'payments.verify')}><OpsPaymentsPage /></Guard>} />
                <Route path="refunds" element={<Guard allow={(me) => isSuperAdmin(me) || opsPerm('billing.manage', 'refunds.request')(me)}><OpsRefundsPage /></Guard>} />
                <Route path="billing" element={<Guard allow={opsPerm('billing.manage', 'transactions.view')}><OpsBillingReportPage /></Guard>} />
              </Route>

              <Route path="admin" element={<Guard allow={isEmployee}><OutletWrap /></Guard>}>
                <Route index element={<Guard allow={isStaff}><AdminOverviewPage /></Guard>} />
                <Route path="books" element={<Guard allow={staffPerm('books.manage')}><AdminBooksPage /></Guard>} />
                <Route path="books/:id" element={<Guard allow={staffPerm('books.manage')}><AdminBookEditorPage /></Guard>} />
                <Route path="languages" element={<Guard allow={staffPerm('catalogue.manage')}><LanguagesAdminPage /></Guard>} />
                <Route path="genres" element={<Guard allow={staffPerm('catalogue.manage')}><GenresAdminPage /></Guard>} />
                <Route path="collections" element={<Guard allow={staffPerm('catalogue.manage')}><CollectionsAdminPage /></Guard>} />
                <Route path="libraries" element={<Navigate to="/dashboard/operations/libraries" replace />} />
                <Route path="users" element={<Guard allow={employeePerm('users.manage')}><AdminUsersPage /></Guard>} />
                <Route path="transactions" element={<Guard allow={employeePerm('transactions.view')}><AdminTransactionsPage /></Guard>} />
                <Route path="reports" element={<Guard allow={employeePerm('reports.view')}><AdminReportsPage /></Guard>} />
                <Route path="audit" element={<Guard allow={employeePerm('audit.view')}><AdminAuditPage /></Guard>} />
              </Route>

              <Route path="super-admin" element={<Guard allow={isSuperAdmin}><OutletWrap /></Guard>}>
                <Route index element={<SuperAdminOverviewPage />} />
                <Route path="staff" element={<StaffPage />} />
                <Route path="plans" element={<PlansPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="health" element={<SystemHealthPage />} />
              </Route>

              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </Suspense>
        <Toaster />
      </BrowserRouter>
    </MotionConfig>
  )
}

function OutletWrap() {
  return <Suspense fallback={<Spinner />}><Outlet /></Suspense>
}

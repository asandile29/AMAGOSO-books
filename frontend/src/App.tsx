import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from '@/store/auth'
import { can, isLibraryAdmin, isStaff, isSuperAdmin } from '@/lib/roles'
import { DashboardIndex, DashboardLayout, PublicLayout, RequireAuth, RequireRole } from '@/components/layout'
import { Spinner, Toaster } from '@/components/ui'
import HomePage from '@/pages/public/HomePage'
import BrowsePage from '@/pages/public/BrowsePage'
import BookDetailsPage from '@/pages/public/BookDetailsPage'
import { AboutPage, ContactPage, GenresPage, LanguagesPage, LibrariesPage, NotFoundPage, PricingPage } from '@/pages/public/InfoPages'
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage } from '@/pages/auth/AuthPages'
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

const lib = () => import('@/pages/library-admin/LibraryAdminPages')
const LibraryOverviewPage = lazy(() => lib().then((m) => ({ default: m.LibraryOverviewPage })))
const MembersPage = lazy(() => lib().then((m) => ({ default: m.MembersPage })))
const InvitationsPage = lazy(() => lib().then((m) => ({ default: m.InvitationsPage })))
const SubscriptionPage = lazy(() => lib().then((m) => ({ default: m.SubscriptionPage })))
const ActivityPage = lazy(() => lib().then((m) => ({ default: m.ActivityPage })))
const LibraryReportsPage = lazy(() => lib().then((m) => ({ default: m.LibraryReportsPage })))
const LibraryProfilePage = lazy(() => lib().then((m) => ({ default: m.LibraryProfilePage })))

const books = () => import('@/pages/admin/AdminBooksPages')
const AdminBooksPage = lazy(() => books().then((m) => ({ default: m.AdminBooksPage })))
const AdminBookEditorPage = lazy(() => books().then((m) => ({ default: m.AdminBookEditorPage })))
const cat = () => import('@/pages/admin/AdminCataloguePages')
const LanguagesAdminPage = lazy(() => cat().then((m) => ({ default: m.LanguagesAdminPage })))
const GenresAdminPage = lazy(() => cat().then((m) => ({ default: m.GenresAdminPage })))
const CollectionsAdminPage = lazy(() => cat().then((m) => ({ default: m.CollectionsAdminPage })))
const plat = () => import('@/pages/admin/AdminPlatformPages')
const AdminOverviewPage = lazy(() => plat().then((m) => ({ default: m.AdminOverviewPage })))
const AdminLibrariesPage = lazy(() => plat().then((m) => ({ default: m.AdminLibrariesPage })))
const AdminUsersPage = lazy(() => plat().then((m) => ({ default: m.AdminUsersPage })))
const AdminTransactionsPage = lazy(() => plat().then((m) => ({ default: m.AdminTransactionsPage })))
const AdminReportsPage = lazy(() => plat().then((m) => ({ default: m.AdminReportsPage })))
const AdminAuditPage = lazy(() => plat().then((m) => ({ default: m.AdminAuditPage })))
const sa = () => import('@/pages/super-admin/SuperAdminPages')
const StaffPage = lazy(() => sa().then((m) => ({ default: m.StaffPage })))
const PlansPage = lazy(() => sa().then((m) => ({ default: m.PlansPage })))
const SettingsPage = lazy(() => sa().then((m) => ({ default: m.SettingsPage })))
const SystemHealthPage = lazy(() => sa().then((m) => ({ default: m.SystemHealthPage })))

const perm = (p: string) => (me: Me) => isStaff(me) && can(me, p)
const anyPerm = (...ps: string[]) => (me: Me) => isStaff(me) && ps.some((p) => can(me, p))

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => window.scrollTo(0, 0), [pathname])
  return null
}

export default function App() {
  const init = useAuth((s) => s.init)
  useEffect(() => init(), [init])

  return (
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

          <Route path="/read/:bookId" element={<RequireAuth><ReadPage /></RequireAuth>} />

          <Route path="/dashboard" element={<RequireAuth><DashboardLayout /></RequireAuth>}>
            <Route index element={<DashboardIndex />} />
            <Route path="settings" element={<AccountSettingsPage />} />

            <Route path="reader">
              <Route index element={<ReaderOverview />} />
              <Route path="library" element={<MyLibraryPage />} />
              <Route path="history" element={<HistoryPage />} />
              <Route path="bookmarks" element={<BookmarksPage />} />
              <Route path="purchases" element={<PurchasesPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
            </Route>

            <Route path="library-admin" element={<RequireRole allow={isLibraryAdmin}><OutletWrap /></RequireRole>}>
              <Route index element={<LibraryOverviewPage />} />
              <Route path="members" element={<MembersPage />} />
              <Route path="invitations" element={<InvitationsPage />} />
              <Route path="subscription" element={<SubscriptionPage />} />
              <Route path="activity" element={<ActivityPage />} />
              <Route path="reports" element={<LibraryReportsPage />} />
              <Route path="profile" element={<LibraryProfilePage />} />
            </Route>

            <Route path="admin" element={<RequireRole allow={isStaff}><OutletWrap /></RequireRole>}>
              <Route index element={<AdminOverviewPage />} />
              <Route path="books" element={<RequireRole allow={anyPerm('books.manage', 'books.publish')}><AdminBooksPage /></RequireRole>} />
              <Route path="books/:id" element={<RequireRole allow={anyPerm('books.manage', 'books.publish')}><AdminBookEditorPage /></RequireRole>} />
              <Route path="languages" element={<RequireRole allow={perm('catalogue.manage')}><LanguagesAdminPage /></RequireRole>} />
              <Route path="genres" element={<RequireRole allow={perm('catalogue.manage')}><GenresAdminPage /></RequireRole>} />
              <Route path="collections" element={<RequireRole allow={perm('catalogue.manage')}><CollectionsAdminPage /></RequireRole>} />
              <Route path="libraries" element={<RequireRole allow={perm('libraries.manage')}><AdminLibrariesPage /></RequireRole>} />
              <Route path="users" element={<RequireRole allow={perm('users.manage')}><AdminUsersPage /></RequireRole>} />
              <Route path="transactions" element={<RequireRole allow={perm('transactions.view')}><AdminTransactionsPage /></RequireRole>} />
              <Route path="reports" element={<RequireRole allow={perm('reports.view')}><AdminReportsPage /></RequireRole>} />
              <Route path="audit" element={<RequireRole allow={perm('reports.view')}><AdminAuditPage /></RequireRole>} />
            </Route>

            <Route path="super-admin" element={<RequireRole allow={isSuperAdmin}><OutletWrap /></RequireRole>}>
              <Route index element={<Navigate to="staff" replace />} />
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
  )
}

function OutletWrap() {
  return <Suspense fallback={<Spinner />}><Outlet /></Suspense>
}

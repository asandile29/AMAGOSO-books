import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import Navbar from './components/common/Navbar'
import Footer from './components/common/Footer'

// Pages
import HomePage from './pages/HomePage'
import BrowsePage from './pages/BrowsePage'
import BookDetailsPage from './pages/BookDetailsPage'
import LanguagesPage from './pages/LanguagesPage'
import GenresPage from './pages/GenresPage'
import LibrariesPage from './pages/LibrariesPage'
import PricingPage from './pages/PricingPage'
import AboutPage from './pages/AboutPage'
import ContactPage from './pages/ContactPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import ReaderDashboard from './pages/ReaderDashboard'
import LibraryUserDashboard from './pages/LibraryUserDashboard'
import LibraryAdminDashboard from './pages/LibraryAdminDashboard'
import AdminDashboard from './pages/AdminDashboard'
import BookReaderPage from './pages/BookReaderPage'

const DASHBOARD_PATHS = ['/dashboard']
const AUTH_PATHS = ['/login', '/register']

function Layout() {
  const location = useLocation()
  const isDashboard = DASHBOARD_PATHS.some((p) => location.pathname.startsWith(p))
  const isAuth = AUTH_PATHS.includes(location.pathname)
  const hideChrome = isDashboard || isAuth

  return (
    <div className="flex flex-col min-h-screen">
      {!hideChrome && <Navbar />}
      <AnimatePresence mode="wait">
        <main className={`flex-1 ${!hideChrome ? '' : ''}`}>
          <Routes location={location} key={location.pathname}>
            {/* Public */}
            <Route path="/" element={<HomePage />} />
            <Route path="/browse" element={<BrowsePage />} />
            <Route path="/books/:id" element={<BookDetailsPage />} />
            <Route path="/languages" element={<LanguagesPage />} />
            <Route path="/genres" element={<GenresPage />} />
            <Route path="/libraries" element={<LibrariesPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />

            {/* Auth */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Dashboards — one root per role (architecture.routing_rules) */}
            <Route path="/dashboard/reader" element={<ReaderDashboard />} />
            <Route path="/dashboard/reader/*" element={<ReaderDashboard />} />
            <Route path="/dashboard/reader/read/:id" element={<BookReaderPage />} />
            <Route path="/dashboard/library" element={<LibraryUserDashboard />} />
            <Route path="/dashboard/library/*" element={<LibraryUserDashboard />} />
            <Route path="/dashboard/library/read/:id" element={<BookReaderPage />} />
            <Route path="/dashboard/library-admin" element={<LibraryAdminDashboard />} />
            <Route path="/dashboard/library-admin/*" element={<LibraryAdminDashboard />} />
            <Route path="/dashboard/admin" element={<AdminDashboard />} />
            <Route path="/dashboard/admin/*" element={<AdminDashboard />} />

            {/* 404 */}
            <Route path="*" element={
              <div className="min-h-screen flex items-center justify-center bg-white pt-20">
                <div className="text-center">
                  <div className="text-8xl font-display font-bold text-charcoal-100 mb-4">404</div>
                  <h2 className="font-display font-bold text-charcoal text-2xl mb-2">Page Not Found</h2>
                  <p className="text-charcoal-400 font-sans mb-6">The page you're looking for doesn't exist.</p>
                  <a href="/" className="btn-primary text-sm">Go Home</a>
                </div>
              </div>
            } />
          </Routes>
        </main>
      </AnimatePresence>
      {!hideChrome && <Footer />}
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Layout />
    </BrowserRouter>
  )
}

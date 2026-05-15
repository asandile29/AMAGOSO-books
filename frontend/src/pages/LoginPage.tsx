import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { BookOpen, Eye, EyeOff, AlertCircle } from 'lucide-react'
import { useAuthStore } from '../store/authStore'

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'andisomagoso@gmail.com', role: 'admin' },
  { label: 'Librarian', email: 'nomsa.khoza@durban.gov.za', role: 'librarian' },
  { label: 'Reader', email: 'sipho.ndlovu@student.ukzn.ac.za', role: 'reader' },
]

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')
  const { login, isLoading } = useAuthStore()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    const ok = await login(email, password)
    if (ok) {
      // Read from store after state update
      setTimeout(() => {
        const storeUser = useAuthStore.getState().user
        if (storeUser?.role === 'admin') navigate('/dashboard/admin')
        else if (storeUser?.role === 'librarian') navigate('/dashboard/librarian')
        else navigate('/dashboard/reader')
      }, 0)
    } else {
      setError('Invalid credentials. Try a demo account below.')
    }
  }

  const fillDemo = (demoEmail: string) => {
    setEmail(demoEmail)
    setPassword('demo1234')
    setError('')
  }

  return (
    <div className="min-h-screen bg-charcoal flex items-center justify-center px-4 py-16">
      {/* Background pattern */}
      <div className="absolute inset-0 opacity-5"
        style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(212,175,55,0.8) 1px, transparent 0)', backgroundSize: '32px 32px' }} />

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        className="relative w-full max-w-md">

        {/* Logo */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-3 group">
            <div className="w-12 h-12 bg-gold rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform">
              <BookOpen size={24} className="text-charcoal" />
            </div>
            <div className="text-left">
              <div className="text-white font-display font-bold text-xl leading-tight">AMAGOSO</div>
              <div className="text-gold text-xs font-sans tracking-wider">DIGITAL LIBRARY</div>
            </div>
          </Link>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          <div className="h-1.5 bg-gold" />
          <div className="p-8">
            <h1 className="font-display font-bold text-charcoal text-2xl mb-1">Welcome back</h1>
            <p className="text-charcoal-400 font-sans text-sm mb-6">Sign in to your library account</p>

            {/* Demo accounts */}
            <div className="bg-gold/5 border border-gold/20 rounded-xl p-4 mb-6">
              <p className="text-xs font-sans font-semibold text-charcoal-500 mb-2">Demo Accounts (password: <code className="bg-charcoal-100 px-1 rounded">demo1234</code>)</p>
              <div className="flex flex-wrap gap-2">
                {DEMO_ACCOUNTS.map((d) => (
                  <button key={d.email} onClick={() => fillDemo(d.email)}
                    className="text-xs font-sans px-3 py-1 rounded-full bg-charcoal text-gold hover:bg-charcoal-700 transition-colors">
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-2 bg-red-50 text-red-600 border border-red-200 rounded-lg px-4 py-3 mb-4 text-sm font-sans">
                <AlertCircle size={16} className="shrink-0" /> {error}
              </motion.div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-charcoal-600 text-xs font-sans font-semibold block mb-1.5">Email Address</label>
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  className="w-full border-2 border-charcoal-100 rounded-xl px-4 py-3 text-sm font-sans text-charcoal focus:outline-none focus:border-gold transition-colors" />
              </div>
              <div>
                <label className="text-charcoal-600 text-xs font-sans font-semibold block mb-1.5">Password</label>
                <div className="relative">
                  <input type={showPw ? 'text' : 'password'} required value={password} onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full border-2 border-charcoal-100 rounded-xl px-4 py-3 pr-11 text-sm font-sans text-charcoal focus:outline-none focus:border-gold transition-colors" />
                  <button type="button" onClick={() => setShowPw(!showPw)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-charcoal-300 hover:text-charcoal transition-colors">
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={isLoading}
                className="w-full btn-primary py-3 text-base disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                {isLoading ? (
                  <><span className="w-4 h-4 border-2 border-charcoal/30 border-t-charcoal rounded-full animate-spin" /> Signing in...</>
                ) : 'Sign In'}
              </button>
            </form>

            <p className="text-center text-charcoal-400 text-sm font-sans mt-6">
              Don't have an account?{' '}
              <Link to="/register" className="text-gold font-semibold hover:underline">Register here</Link>
            </p>
          </div>
        </div>

        <p className="text-center text-charcoal-500 text-xs font-sans mt-6">
          <Link to="/" className="hover:text-gold transition-colors">← Back to home</Link>
        </p>
      </motion.div>
    </div>
  )
}

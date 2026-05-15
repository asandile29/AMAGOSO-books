import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { BookOpen, Eye, EyeOff } from 'lucide-react'
import { useAuthStore } from '../store/authStore'
import type { UserRole } from '../types'

const ROLES: { value: UserRole; label: string; desc: string }[] = [
  { value: 'reader', label: 'Reader', desc: 'Browse and read books' },
  { value: 'librarian', label: 'Librarian', desc: 'Manage a library collection' },
  { value: 'author', label: 'Author', desc: 'Submit manuscripts' },
]

export default function RegisterPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [institution, setInstitution] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [role, setRole] = useState<UserRole>('reader')
  const { register, isLoading } = useAuthStore()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const ok = await register({ name, email, password, role, institution })
    if (ok) {
      if (role === 'librarian') navigate('/dashboard/librarian')
      else navigate('/dashboard/reader')
    }
  }

  return (
    <div className="min-h-screen bg-charcoal flex items-center justify-center px-4 py-16">
      <div className="absolute inset-0 opacity-5"
        style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(212,175,55,0.8) 1px, transparent 0)', backgroundSize: '32px 32px' }} />

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        className="relative w-full max-w-lg">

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
            <h1 className="font-display font-bold text-charcoal text-2xl mb-1">Create your account</h1>
            <p className="text-charcoal-400 font-sans text-sm mb-6">Join the AMAGOSO digital library community</p>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Role selection */}
              <div>
                <label className="text-charcoal-600 text-xs font-sans font-semibold block mb-2">I am a...</label>
                <div className="grid grid-cols-3 gap-2">
                  {ROLES.map((r) => (
                    <button key={r.value} type="button" onClick={() => setRole(r.value)}
                      className={`p-3 rounded-xl border-2 text-center transition-all ${
                        role === r.value
                          ? 'border-gold bg-gold/5'
                          : 'border-charcoal-100 hover:border-charcoal-200'
                      }`}>
                      <div className={`text-xs font-sans font-semibold ${role === r.value ? 'text-gold-700' : 'text-charcoal'}`}>{r.label}</div>
                      <div className="text-charcoal-400 text-xs font-sans mt-0.5 leading-tight">{r.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-charcoal-600 text-xs font-sans font-semibold block mb-1.5">Full Name *</label>
                  <input type="text" required value={name} onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full border-2 border-charcoal-100 rounded-xl px-4 py-3 text-sm font-sans focus:outline-none focus:border-gold transition-colors" />
                </div>
                <div>
                  <label className="text-charcoal-600 text-xs font-sans font-semibold block mb-1.5">Email *</label>
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@email.com"
                    className="w-full border-2 border-charcoal-100 rounded-xl px-4 py-3 text-sm font-sans focus:outline-none focus:border-gold transition-colors" />
                </div>
              </div>

              <div>
                <label className="text-charcoal-600 text-xs font-sans font-semibold block mb-1.5">
                  Institution {role !== 'reader' ? '*' : '(optional)'}
                </label>
                <input type="text" required={role !== 'reader'} value={institution} onChange={(e) => setInstitution(e.target.value)}
                  placeholder="Library, university, school..."
                  className="w-full border-2 border-charcoal-100 rounded-xl px-4 py-3 text-sm font-sans focus:outline-none focus:border-gold transition-colors" />
              </div>

              <div>
                <label className="text-charcoal-600 text-xs font-sans font-semibold block mb-1.5">Password *</label>
                <div className="relative">
                  <input type={showPw ? 'text' : 'password'} required value={password} onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    minLength={6}
                    className="w-full border-2 border-charcoal-100 rounded-xl px-4 py-3 pr-11 text-sm font-sans focus:outline-none focus:border-gold transition-colors" />
                  <button type="button" onClick={() => setShowPw(!showPw)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-charcoal-300 hover:text-charcoal transition-colors">
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={isLoading}
                className="w-full btn-primary py-3 text-base disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                {isLoading ? (
                  <><span className="w-4 h-4 border-2 border-charcoal/30 border-t-charcoal rounded-full animate-spin" /> Creating account...</>
                ) : 'Create Account'}
              </button>
            </form>

            <p className="text-center text-charcoal-400 text-sm font-sans mt-6">
              Already have an account?{' '}
              <Link to="/login" className="text-gold font-semibold hover:underline">Sign in here</Link>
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

import { useState } from 'react'
import { motion } from 'framer-motion'
import { PenLine, CheckCircle2, Upload, Globe, DollarSign, BookOpen } from 'lucide-react'
import { AUTHORS } from '../data/seed'

const LANGUAGE_OPTIONS = ['isiZulu', 'isiXhosa', 'Afrikaans', 'English', 'Sepedi', 'Sesotho', 'Setswana', 'siSwati', 'Tshivenda', 'Xitsonga', 'isiNdebele']

export default function AuthorsPage() {
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-screen bg-white pt-20">
      <div className="bg-charcoal py-16 border-b-4 border-gold/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-gold font-sans font-semibold text-sm tracking-widest uppercase mb-2">For Writers</p>
          <h1 className="text-white font-display font-bold text-3xl md:text-4xl mb-3">Submit Your Manuscript</h1>
          <p className="text-charcoal-300 font-body text-lg max-w-2xl">
            AMAGOSO is actively seeking manuscripts in all 11 South African official languages. We help African authors reach readers across the continent while maintaining full ownership of their work.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid md:grid-cols-2 gap-14">
          {/* Benefits */}
          <div>
            <h2 className="font-display font-bold text-charcoal text-2xl mb-6">Why Publish with AMAGOSO?</h2>
            <div className="space-y-5 mb-10">
              {[
                { icon: Globe, title: 'Pan-African Reach', desc: 'Your work reaches readers at libraries, schools, and universities across South Africa and beyond.' },
                { icon: DollarSign, title: 'You Own Your Work', desc: 'Authors retain full intellectual property rights. We license, not acquire, your content.' },
                { icon: BookOpen, title: 'Any Language Welcome', desc: 'We actively prioritize manuscripts in indigenous languages that are underrepresented in publishing.' },
                { icon: PenLine, title: 'Editorial Support', desc: 'Our team offers editorial guidance and translation assistance for authors who need it.' },
              ].map(({ icon: Icon, title, desc }) => (
                <div key={title} className="flex gap-4">
                  <div className="w-10 h-10 bg-charcoal rounded-xl flex items-center justify-center shrink-0">
                    <Icon size={18} className="text-gold" />
                  </div>
                  <div>
                    <h3 className="font-sans font-semibold text-charcoal text-sm mb-1">{title}</h3>
                    <p className="text-charcoal-500 font-sans text-sm leading-relaxed">{desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-charcoal-50 rounded-xl p-5 border border-charcoal-100">
              <h3 className="font-display font-semibold text-charcoal mb-3">Accepted Genres</h3>
              <div className="flex flex-wrap gap-2">
                {['Folk Tales', 'History', 'Poetry', 'Fiction', 'Biography', 'Children\'s', 'Academic', 'Business', 'Philosophy', 'Heritage'].map((g) => (
                  <span key={g} className="bg-white border border-charcoal-200 text-charcoal-600 text-xs font-sans px-3 py-1 rounded-full">{g}</span>
                ))}
              </div>
            </div>

            {/* Featured authors */}
            <div className="mt-10">
              <h3 className="font-display font-bold text-charcoal text-xl mb-5">Published Authors</h3>
              <div className="space-y-4">
                {AUTHORS.slice(0, 4).map((author) => (
                  <div key={author.id} className="flex items-center gap-3 p-3 bg-charcoal-50 rounded-xl border border-charcoal-100">
                    <div className="w-10 h-10 rounded-full bg-charcoal flex items-center justify-center text-xl">{author.avatar}</div>
                    <div>
                      <div className="font-sans font-semibold text-charcoal text-sm">{author.name}</div>
                      <div className="text-charcoal-400 text-xs font-sans">{author.location} · {author.languages.join(', ')}</div>
                    </div>
                    <div className="ml-auto text-xs text-gold font-sans font-semibold">{author.bookCount} titles</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Submission form */}
          <div>
            {submitted ? (
              <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                className="bg-charcoal-50 rounded-2xl p-10 text-center border border-charcoal-100">
                <CheckCircle2 size={48} className="text-gold mx-auto mb-4" />
                <h3 className="font-display font-bold text-charcoal text-2xl mb-2">Submission Received!</h3>
                <p className="text-charcoal-500 font-sans text-sm leading-relaxed">
                  Thank you for your interest in publishing with AMAGOSO. Our editorial team will review your submission and be in touch within 5–7 business days.
                </p>
                <p className="text-charcoal-400 font-sans text-xs mt-4">Queries: andisomagoso@gmail.com</p>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="bg-charcoal rounded-2xl p-8 space-y-5">
                <h2 className="text-white font-display font-bold text-xl mb-2">Manuscript Submission</h2>
                <p className="text-charcoal-400 text-xs font-sans mb-2">All fields are required. A member of our team will respond within 5 business days.</p>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-charcoal-300 text-xs font-sans block mb-1.5">Full Name *</label>
                    <input required type="text" className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-3 py-2.5 text-sm font-sans focus:outline-none focus:border-gold placeholder:text-charcoal-500" placeholder="Your name" />
                  </div>
                  <div>
                    <label className="text-charcoal-300 text-xs font-sans block mb-1.5">Email *</label>
                    <input required type="email" className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-3 py-2.5 text-sm font-sans focus:outline-none focus:border-gold placeholder:text-charcoal-500" placeholder="you@email.com" />
                  </div>
                </div>

                <div>
                  <label className="text-charcoal-300 text-xs font-sans block mb-1.5">Manuscript Title *</label>
                  <input required type="text" className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-3 py-2.5 text-sm font-sans focus:outline-none focus:border-gold placeholder:text-charcoal-500" placeholder="Title of your work" />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-charcoal-300 text-xs font-sans block mb-1.5">Language *</label>
                    <select required className="w-full bg-white/10 text-charcoal-300 border border-white/20 rounded-lg px-3 py-2.5 text-sm font-sans focus:outline-none focus:border-gold">
                      <option value="">Select language</option>
                      {LANGUAGE_OPTIONS.map((l) => <option key={l} value={l}>{l}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-charcoal-300 text-xs font-sans block mb-1.5">Genre *</label>
                    <select required className="w-full bg-white/10 text-charcoal-300 border border-white/20 rounded-lg px-3 py-2.5 text-sm font-sans focus:outline-none focus:border-gold">
                      <option value="">Select genre</option>
                      {['Folk Tales', 'History', 'Poetry', 'Fiction', 'Biography', "Children's", 'Academic', 'Business', 'Philosophy', 'Heritage'].map((g) => <option key={g}>{g}</option>)}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-charcoal-300 text-xs font-sans block mb-1.5">Synopsis (250–500 words) *</label>
                  <textarea required rows={5} className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-3 py-2.5 text-sm font-sans focus:outline-none focus:border-gold placeholder:text-charcoal-500 resize-none" placeholder="Describe your manuscript..." />
                </div>

                <div className="border-2 border-dashed border-white/20 rounded-xl p-5 text-center hover:border-gold/40 transition-colors cursor-pointer">
                  <Upload size={22} className="text-charcoal-400 mx-auto mb-2" />
                  <p className="text-charcoal-400 text-xs font-sans">Upload manuscript sample (PDF, max 10MB)</p>
                  <p className="text-charcoal-500 text-xs font-sans mt-0.5">Or email directly to andisomagoso@gmail.com</p>
                </div>

                <button type="submit" className="w-full btn-primary py-3 text-sm">
                  Submit Manuscript
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  )
}

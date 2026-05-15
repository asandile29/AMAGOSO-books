import { useState } from 'react'
import { motion } from 'framer-motion'
import { Mail, Phone, MapPin, Clock, CheckCircle2 } from 'lucide-react'

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-screen bg-white pt-20">
      <div className="bg-charcoal py-16 border-b-4 border-gold/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-gold font-sans font-semibold text-sm tracking-widest uppercase mb-2">Get in Touch</p>
          <h1 className="text-white font-display font-bold text-3xl md:text-4xl">Contact AMAGOSO</h1>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid md:grid-cols-2 gap-12">
          {/* Info */}
          <div>
            <h2 className="font-display font-bold text-charcoal text-2xl mb-6">We'd love to hear from you</h2>
            <p className="font-body text-charcoal-600 text-base leading-relaxed mb-8">
              Whether you're a library seeking a partnership, an author with a manuscript, a municipality exploring digitization, or a reader with a question — reach out. We respond to every enquiry.
            </p>

            <div className="space-y-5 mb-10">
              {[
                { icon: Mail, label: 'Email', value: 'andisomagoso@gmail.com', href: 'mailto:andisomagoso@gmail.com' },
                { icon: Phone, label: 'Phone', value: '069 982 7386', href: 'tel:0699827386' },
                { icon: MapPin, label: 'Location', value: 'Durban, KwaZulu-Natal, South Africa', href: null },
                { icon: Clock, label: 'Response time', value: 'Within 2 business days', href: null },
              ].map(({ icon: Icon, label, value, href }) => (
                <div key={label} className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-charcoal rounded-xl flex items-center justify-center shrink-0">
                    <Icon size={18} className="text-gold" />
                  </div>
                  <div>
                    <div className="text-charcoal-400 text-xs font-sans mb-0.5">{label}</div>
                    {href ? (
                      <a href={href} className="text-charcoal font-sans font-medium text-sm hover:text-gold transition-colors">{value}</a>
                    ) : (
                      <div className="text-charcoal font-sans font-medium text-sm">{value}</div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-charcoal-50 rounded-xl p-5 border border-charcoal-100">
              <h3 className="font-display font-semibold text-charcoal text-base mb-3">Quick Enquiry Links</h3>
              <div className="space-y-2">
                {[
                  { label: 'Library Partnership Demo', subject: 'Library Partnership Demo Request' },
                  { label: 'Author Manuscript Submission', subject: 'Author Manuscript Submission' },
                  { label: 'Join Platform Waitlist', subject: 'Platform Waitlist' },
                  { label: 'Municipal Archive Digitization', subject: 'Municipal Archive Digitization Enquiry' },
                ].map(({ label, subject }) => (
                  <a key={label} href={`mailto:andisomagoso@gmail.com?subject=${encodeURIComponent(subject)}`}
                    className="block text-sm font-sans text-gold hover:underline py-1">
                    → {label}
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Form */}
          <div>
            {submitted ? (
              <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                className="bg-charcoal-50 rounded-2xl p-10 text-center border border-charcoal-100 h-full flex flex-col items-center justify-center">
                <CheckCircle2 size={52} className="text-gold mx-auto mb-5" />
                <h3 className="font-display font-bold text-charcoal text-2xl mb-3">Message Sent!</h3>
                <p className="text-charcoal-500 font-sans text-sm leading-relaxed max-w-xs">
                  Thank you for reaching out. We'll be in touch within 2 business days.
                </p>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="bg-charcoal rounded-2xl p-8 space-y-5">
                <h2 className="text-white font-display font-bold text-xl">Send a Message</h2>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-charcoal-300 text-xs font-sans block mb-1.5">Full Name *</label>
                    <input required type="text" placeholder="Your name"
                      className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-3 py-2.5 text-sm font-sans focus:outline-none focus:border-gold placeholder:text-charcoal-500" />
                  </div>
                  <div>
                    <label className="text-charcoal-300 text-xs font-sans block mb-1.5">Email *</label>
                    <input required type="email" placeholder="you@email.com"
                      className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-3 py-2.5 text-sm font-sans focus:outline-none focus:border-gold placeholder:text-charcoal-500" />
                  </div>
                </div>
                <div>
                  <label className="text-charcoal-300 text-xs font-sans block mb-1.5">Organisation / Institution</label>
                  <input type="text" placeholder="Your organisation (optional)"
                    className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-3 py-2.5 text-sm font-sans focus:outline-none focus:border-gold placeholder:text-charcoal-500" />
                </div>
                <div>
                  <label className="text-charcoal-300 text-xs font-sans block mb-1.5">Subject *</label>
                  <select required className="w-full bg-white/10 text-charcoal-300 border border-white/20 rounded-lg px-3 py-2.5 text-sm font-sans focus:outline-none focus:border-gold">
                    <option value="">Select a subject</option>
                    <option>Library Partnership</option>
                    <option>Author Submission</option>
                    <option>Municipal Archive</option>
                    <option>General Enquiry</option>
                    <option>Technical Support</option>
                  </select>
                </div>
                <div>
                  <label className="text-charcoal-300 text-xs font-sans block mb-1.5">Message *</label>
                  <textarea required rows={5} placeholder="Tell us about your enquiry..."
                    className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-3 py-2.5 text-sm font-sans focus:outline-none focus:border-gold placeholder:text-charcoal-500 resize-none" />
                </div>
                <button type="submit" className="w-full btn-primary py-3 text-sm">Send Message</button>
              </form>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  )
}

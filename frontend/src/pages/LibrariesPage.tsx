import { motion } from 'framer-motion'
import { Building2, MapPin, Users, Mail, CheckCircle2 } from 'lucide-react'
import { LIBRARIES } from '../data/seed'

const BENEFITS = [
  'Access to 2,400+ indigenous African titles',
  'All 11 official South African languages',
  'Full usage statistics and reporting dashboard',
  'Reader management and borrowing tracking',
  'Digitization support for local archives',
  'Affordable subscription pricing for public institutions',
  'API integration with existing library systems',
  'POPIA-compliant data management',
]

export default function LibrariesPage() {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-screen bg-white pt-20">
      {/* Hero */}
      <div className="bg-charcoal py-16 border-b-4 border-gold/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-gold font-sans font-semibold text-sm tracking-widest uppercase mb-2">For Institutions</p>
          <h1 className="text-white font-display font-bold text-3xl md:text-4xl mb-3">Library & Institutional Partnerships</h1>
          <p className="text-charcoal-300 font-body text-lg max-w-2xl">
            An affordable, proudly South African alternative to international database subscriptions. Keep your budget local. Serve your community better.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <a href="mailto:andisomagoso@gmail.com?subject=Library Partnership Demo Request"
              className="btn-primary text-sm">
              Request Partnership Demo
            </a>
            <a href="mailto:andisomagoso@gmail.com?subject=Pricing Enquiry"
              className="btn-secondary text-sm">
              Enquire About Pricing
            </a>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        {/* Benefits */}
        <div className="grid md:grid-cols-2 gap-12 mb-20 items-center">
          <div>
            <p className="text-gold font-sans font-semibold text-sm tracking-widest uppercase mb-2">Why Partner with Us</p>
            <h2 className="font-display font-bold text-charcoal text-3xl mb-5">Built for South African Libraries</h2>
            <p className="font-body text-charcoal-600 text-base leading-relaxed mb-6">
              Unlike international database providers, AMAGOSO is designed specifically for the South African context — our content, our languages, our communities. Every subscription keeps investment in South African publishing and authors.
            </p>
            <div className="space-y-3">
              {BENEFITS.map((b) => (
                <div key={b} className="flex items-start gap-3">
                  <CheckCircle2 size={18} className="text-gold mt-0.5 shrink-0" />
                  <span className="text-charcoal-700 font-sans text-sm">{b}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-charcoal rounded-2xl p-8 border-l-4 border-gold">
            <h3 className="text-white font-display font-bold text-xl mb-4">Request a Demo</h3>
            <p className="text-charcoal-300 font-sans text-sm mb-6">Our team will walk you through the platform and discuss pricing for your institution type.</p>
            <div className="space-y-3">
              <input type="text" placeholder="Institution Name" className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-4 py-3 text-sm font-sans focus:outline-none focus:border-gold placeholder:text-charcoal-500" />
              <input type="email" placeholder="Contact Email" className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-4 py-3 text-sm font-sans focus:outline-none focus:border-gold placeholder:text-charcoal-500" />
              <select className="w-full bg-white/10 text-charcoal-300 border border-white/20 rounded-lg px-4 py-3 text-sm font-sans focus:outline-none focus:border-gold">
                <option>Select Institution Type</option>
                <option>Public Library</option>
                <option>University / College</option>
                <option>School</option>
                <option>Municipality</option>
                <option>Government Archive</option>
              </select>
              <a href="mailto:andisomagoso@gmail.com?subject=Library Partnership Demo Request"
                className="block w-full btn-primary text-center text-sm">
                Submit Request
              </a>
            </div>
          </div>
        </div>

        {/* Current partners */}
        <div>
          <div className="flex items-center justify-between mb-8">
            <h2 className="font-display font-bold text-charcoal text-2xl">Current Partner Institutions</h2>
            <span className="bg-gold/10 text-gold-700 text-xs font-sans font-semibold px-3 py-1 rounded-full">{LIBRARIES.length} Partners</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {LIBRARIES.map((lib, i) => (
              <motion.div
                key={lib.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.06 }}
                className="bg-charcoal-50 rounded-xl border border-charcoal-100 p-5 hover:shadow-md hover:border-gold/30 transition-all"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="w-9 h-9 bg-charcoal rounded-lg flex items-center justify-center">
                    <Building2 size={17} className="text-gold" />
                  </div>
                  <span className="bg-white text-charcoal-500 text-xs font-sans border border-charcoal-100 px-2 py-0.5 rounded-full">{lib.type}</span>
                </div>
                <h3 className="font-display font-semibold text-charcoal text-sm leading-snug mb-2">{lib.name}</h3>
                <p className="flex items-center gap-1 text-xs text-charcoal-400 font-sans mb-1"><MapPin size={11} /> {lib.location}</p>
                <p className="flex items-center gap-1 text-xs text-charcoal-400 font-sans mb-1"><Users size={11} /> {lib.memberCount.toLocaleString()} members</p>
                <p className="flex items-center gap-1 text-xs text-charcoal-400 font-sans"><Mail size={11} /> {lib.contact}</p>
                <p className="text-xs text-gold font-sans font-semibold mt-3">Partner since {lib.partnerSince}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  )
}

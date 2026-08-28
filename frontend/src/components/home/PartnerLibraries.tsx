import { motion } from 'framer-motion'
import { Building2, MapPin, Users } from 'lucide-react'
import { LIBRARIES } from '../../data/seed'

const TYPE_COLORS: Record<string, string> = {
  Public: 'bg-blue-50 text-blue-700',
  University: 'bg-purple-50 text-purple-700',
  Municipal: 'bg-green-50 text-green-700',
  School: 'bg-orange-50 text-orange-700',
  Special: 'bg-red-50 text-red-700',
}

export default function PartnerLibraries() {
  return (
    <section className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <motion.p initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }}
            className="text-brown-terracotta font-sans font-semibold text-sm tracking-widest uppercase mb-2">
            Trusted Partners
          </motion.p>
          <motion.h2 initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            className="section-title">
            Partner Libraries & Institutions
          </motion.h2>
          <motion.p initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.1 }}
            className="section-subtitle">
            Serving public libraries, universities, schools and municipalities across South Africa
          </motion.p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {LIBRARIES.map((lib, i) => (
            <motion.div
              key={lib.id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
              className="bg-white rounded-2xl border border-brown-border p-5 hover:shadow-lg hover:border-brown-dark/25 transition-all"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="w-9 h-9 bg-brown-dark rounded-lg flex items-center justify-center shadow-sm">
                  <Building2 size={17} className="text-white" />
                </div>
                <span className={`text-xs font-sans font-semibold px-2 py-0.5 rounded-full ${TYPE_COLORS[lib.type]}`}>
                  {lib.type}
                </span>
              </div>
              <h3 className="font-display font-semibold text-charcoal text-sm leading-snug mb-2">{lib.name}</h3>
              <div className="flex items-center gap-1 text-xs text-charcoal-400 font-sans mb-1">
                <MapPin size={11} /> {lib.location}, {lib.province}
              </div>
              <div className="flex items-center gap-1 text-xs text-charcoal-400 font-sans mb-3">
                <Users size={11} /> {lib.memberCount.toLocaleString()} members
              </div>
              <div className="text-xs text-brown-rich font-sans font-semibold">Partner since {lib.partnerSince}</div>
            </motion.div>
          ))}
        </div>

        <div className="text-center mt-10">
          <a href="mailto:andisomagoso@gmail.com?subject=Library Partnership Demo Request"
            className="btn-primary inline-flex items-center gap-2 text-sm">
            Become a Partner Institution
          </a>
        </div>
      </div>
    </section>
  )
}

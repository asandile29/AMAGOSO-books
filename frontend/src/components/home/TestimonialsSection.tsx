import { motion } from 'framer-motion'
import { Quote } from 'lucide-react'
import { TESTIMONIALS } from '../../data/seed'

export default function TestimonialsSection() {
  return (
    <section className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <motion.p initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }}
            className="text-gold font-sans font-semibold text-sm tracking-widest uppercase mb-2">
            What People Say
          </motion.p>
          <motion.h2 initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            className="section-title">
            Voices from Our Community
          </motion.h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {TESTIMONIALS.map((t, i) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="bg-charcoal-50 rounded-2xl p-7 border border-charcoal-100 hover:border-gold/30 hover:shadow-md transition-all relative"
            >
              <Quote size={28} className="text-gold/30 absolute top-5 right-6" />
              <p className="font-body text-charcoal-700 text-base leading-relaxed mb-6 relative z-10">
                "{t.text}"
              </p>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-charcoal flex items-center justify-center text-xl">
                  {t.avatar}
                </div>
                <div>
                  <div className="font-sans font-semibold text-charcoal text-sm">{t.name}</div>
                  <div className="font-sans text-charcoal-400 text-xs">{t.role} · {t.institution}</div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}

import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { LANGUAGES_LIST } from '../../data/seed'

export default function LanguagesSection() {
  return (
    <section className="py-20 bg-charcoal-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <motion.p initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }}
            className="text-brown-terracotta font-sans font-semibold text-sm tracking-widest uppercase mb-2">
            11 Official Languages
          </motion.p>
          <motion.h2 initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            className="section-title">
            Every Voice, Every Tongue
          </motion.h2>
          <motion.p initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.1 }}
            className="section-subtitle">
            South Africa's linguistic diversity is one of its greatest treasures. We preserve and celebrate literature in all 11 official languages.
          </motion.p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {LANGUAGES_LIST.map((lang, i) => (
            <motion.div
              key={lang.name}
              initial={{ opacity: 0, y: 15 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.06 }}
              whileHover={{ y: -3 }}
            >
              <Link to={`/languages?lang=${lang.name}`}
                className="block p-5 bg-white rounded-2xl border border-brown-border hover:border-brown-dark/25 hover:shadow-lg transition-all group">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: lang.color }} />
                  <h3 className="font-display font-semibold text-charcoal group-hover:text-brown-dark transition-colors">{lang.name}</h3>
                </div>
                <p className="text-charcoal-400 text-xs font-sans mb-1">{lang.region}</p>
                <p className="text-charcoal-500 text-xs font-sans">
                  <span className="font-semibold text-charcoal-600">{lang.speakers}</span> speakers
                </p>
                <div className="mt-3 text-brown-rich text-xs font-sans font-semibold group-hover:underline">
                  Browse collection →
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}

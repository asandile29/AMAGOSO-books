import { motion } from 'framer-motion'
import { BookOpen, Building2, Users, Globe, MapPin, PenLine } from 'lucide-react'

const ICONS: Record<string, React.ElementType> = {
  BookOpen, Building2, Users, Globe, MapPin, PenLine,
}

const STATS = [
  { label: 'Books in Collection', value: '2,400+', icon: 'BookOpen' },
  { label: 'Partner Libraries', value: '47', icon: 'Building2' },
  { label: 'Active Readers', value: '18,500+', icon: 'Users' },
  { label: 'Languages Supported', value: '11', icon: 'Globe' },
  { label: 'Municipalities Served', value: '23', icon: 'MapPin' },
  { label: 'Authors Published', value: '340+', icon: 'PenLine' },
]

export default function StatsSection() {
  return (
    <section className="py-20 bg-white border-y border-brown-border relative overflow-hidden">
      <div className="absolute inset-0 opacity-5"
        style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(59,36,24,0.08) 1px, transparent 0)', backgroundSize: '32px 32px' }}
      />
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-12"
        >
          <p className="text-brown-terracotta font-sans font-semibold text-sm tracking-widest uppercase mb-2">By the Numbers</p>
          <h2 className="text-charcoal font-display font-bold text-3xl md:text-4xl">Growing Africa's Digital Archive</h2>
        </motion.div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {STATS.map((stat, i) => {
            const Icon = ICONS[stat.icon]
            return (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                className="bg-white border border-brown-border rounded-2xl p-5 text-center hover:border-brown-dark/25 hover:shadow-lg transition-all"
              >
                <Icon size={22} className="text-brown-terracotta mx-auto mb-3" />
                <div className="text-charcoal font-display font-bold text-2xl mb-1">{stat.value}</div>
                <div className="text-charcoal-500 text-xs font-sans leading-tight">{stat.label}</div>
              </motion.div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

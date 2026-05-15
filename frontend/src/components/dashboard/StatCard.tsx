import { motion } from 'framer-motion'

interface StatCardProps {
  icon: React.ElementType
  label: string
  value: string | number
  sub?: string
  index?: number
  accent?: boolean
}

export default function StatCard({ icon: Icon, label, value, sub, index = 0, accent = false }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.07 }}
      className={`rounded-xl p-5 border ${accent ? 'bg-charcoal border-charcoal text-white' : 'bg-white border-charcoal-100'}`}
    >
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center mb-3 ${accent ? 'bg-gold/20' : 'bg-charcoal-50'}`}>
        <Icon size={18} className={accent ? 'text-gold' : 'text-charcoal-500'} />
      </div>
      <div className={`font-display font-bold text-2xl mb-0.5 ${accent ? 'text-white' : 'text-charcoal'}`}>{value}</div>
      <div className={`font-sans text-xs font-semibold ${accent ? 'text-charcoal-300' : 'text-charcoal-500'}`}>{label}</div>
      {sub && <div className={`font-sans text-xs mt-1 ${accent ? 'text-charcoal-400' : 'text-charcoal-400'}`}>{sub}</div>}
    </motion.div>
  )
}

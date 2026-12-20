import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

/** The official Amagoso Books logo. `light` is the white artwork for dark surfaces. */
export function Logo({ light = false, className = 'h-9' }: { light?: boolean; className?: string }) {
  return (
    <img
      src={light ? '/AMBLogo-white.png' : '/AMBLogo.png'}
      alt="Amagoso Books"
      className={`w-auto select-none ${className}`}
      draggable={false}
    />
  )
}

/** The diamond-and-dots motif from the logo's "a", used as a small ornament. */
export function Diamond({ className = 'text-copper-500', size = 10 }: { className?: string; size?: number }) {
  return (
    <svg width={size} height={size * 2.2} viewBox="0 0 10 22" className={className} aria-hidden>
      <circle cx="5" cy="1.6" r="1.6" fill="currentColor" />
      <path d="M5 6.5 L8.5 11 L5 15.5 L1.5 11 Z" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="5" cy="20.4" r="1.6" fill="currentColor" />
    </svg>
  )
}

export function Eyebrow({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`eyebrow inline-flex items-center gap-2 ${className}`}><span className="h-px w-6 bg-current opacity-60" />{children}</p>
}

/** Fades content in as it scrolls into view. Disabled when the user prefers reduced motion. */
export function Reveal({ children, delay = 0, className = '', as = 'div' }: { children: ReactNode; delay?: number; className?: string; as?: 'div' | 'section' | 'li' }) {
  const reduce = useReducedMotion()
  const Comp = motion[as]
  if (reduce) return <Comp className={className}>{children}</Comp>
  return (
    <Comp
      className={className}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </Comp>
  )
}

/** Page-level fade for dashboard routes. */
export function PageFade({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion()
  if (reduce) return <>{children}</>
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: 'easeOut' }}>
      {children}
    </motion.div>
  )
}

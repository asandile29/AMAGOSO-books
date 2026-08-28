import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'

export default function PricingPage() {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-screen bg-brown-ivory pt-20">
      <section className="bg-brown-dark py-14 border-b border-brown-rich">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-brown-warm font-display text-4xl mb-3">Pricing</h1>
          <p className="text-charcoal-200 font-sans max-w-2xl">
            Choose the access model that fits your reading journey or institution.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid md:grid-cols-2 gap-6">
        <article className="bg-brown-warm border border-brown-border rounded-2xl p-8">
          <p className="text-brown-rich text-xs font-sans tracking-[0.14em] uppercase mb-2">Individual Access</p>
          <h2 className="font-display text-3xl text-brown-dark mb-3">For Readers</h2>
          <p className="text-charcoal-500 font-sans mb-6">
            Personal access to the Amagoso collection with reading history, saved books, and progress tracking.
          </p>
          <Link to="/register" className="btn-primary">Get Access</Link>
        </article>

        <article className="bg-brown-warm border border-brown-border rounded-2xl p-8">
          <p className="text-brown-rich text-xs font-sans tracking-[0.14em] uppercase mb-2">Library Access</p>
          <h2 className="font-display text-3xl text-brown-dark mb-3">For Institutions</h2>
          <p className="text-charcoal-500 font-sans mb-6">
            Institutional subscriptions for libraries, schools and organisations with managed user access.
          </p>
          <Link to="/libraries" className="btn-secondary">Talk to Amagoso</Link>
        </article>
      </section>
    </motion.div>
  )
}

import { motion } from 'framer-motion'
import HeroSection from '../components/home/HeroSection'
import FeaturedBooks from '../components/home/FeaturedBooks'
import StatsSection from '../components/home/StatsSection'
import LanguagesSection from '../components/home/LanguagesSection'
import PartnerLibraries from '../components/home/PartnerLibraries'
import TestimonialsSection from '../components/home/TestimonialsSection'

export default function HomePage() {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
      <HeroSection />
      <FeaturedBooks />
      <StatsSection />
      <LanguagesSection />
      <PartnerLibraries />
      <TestimonialsSection />

      {/* CTA Section */}
      <section className="py-20 bg-charcoal">
        <div className="max-w-3xl mx-auto px-4 text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
            <div className="w-12 h-1 bg-gold mx-auto mb-6" />
            <h2 className="text-white font-display font-bold text-3xl md:text-4xl mb-4">
              Ready to Preserve Your Library's Heritage?
            </h2>
            <p className="text-charcoal-300 font-body text-lg mb-8">
              Join 47 libraries and institutions already using AMAGOSO to digitize, preserve, and share African indigenous knowledge.
            </p>
            <div className="flex flex-wrap gap-4 justify-center">
              <a href="mailto:andisomagoso@gmail.com?subject=Library Partnership Demo Request"
                className="btn-primary text-base">
                Request a Demo
              </a>
              <a href="mailto:andisomagoso@gmail.com?subject=Platform Waitlist"
                className="btn-secondary text-base">
                Join the Waitlist
              </a>
            </div>
          </motion.div>
        </div>
      </section>
    </motion.div>
  )
}

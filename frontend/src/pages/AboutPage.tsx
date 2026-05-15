import { motion } from 'framer-motion'
import { BookOpen, Target, Eye, Heart } from 'lucide-react'

export default function AboutPage() {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-screen bg-white pt-20">
      <div className="bg-charcoal py-16 border-b-4 border-gold/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-gold font-sans font-semibold text-sm tracking-widest uppercase mb-2">Our Story</p>
          <h1 className="text-white font-display font-bold text-3xl md:text-4xl">About AMAGOSO HOLDINGS</h1>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        {/* Origin */}
        <section className="mb-16">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 bg-charcoal rounded-lg flex items-center justify-center">
              <BookOpen size={16} className="text-gold" />
            </div>
            <h2 className="font-display font-bold text-charcoal text-2xl">Our Origin</h2>
          </div>
          <p className="font-body text-charcoal-700 text-base leading-relaxed mb-4">
            AMAGOSO HOLDINGS was founded in Durban, KwaZulu-Natal with a simple but urgent belief: African knowledge belongs to African people, and the digital revolution must not leave indigenous literature behind.
          </p>
          <p className="font-body text-charcoal-700 text-base leading-relaxed mb-4">
            The name <em>Amagoso</em> — meaning "branches" in isiZulu — reflects our vision: like the mighty branches of the Baobab tree, we extend outward to carry knowledge to every corner of the continent, while remaining rooted in African heritage, African languages, and African ways of knowing.
          </p>
          <p className="font-body text-charcoal-700 text-base leading-relaxed">
            We saw that South African libraries, schools, and municipalities were spending precious budgets on international databases that contained almost none of the literature their communities needed. We built AMAGOSO to change that.
          </p>
        </section>

        {/* Mission, Vision, Values */}
        <div className="grid md:grid-cols-3 gap-6 mb-16">
          {[
            { icon: Target, title: 'Mission', text: 'To digitize, preserve, and democratize access to African indigenous literature, making it available to every library, school, and reader across South Africa and the continent.' },
            { icon: Eye, title: 'Vision', text: 'A future where every African child can read stories from their own culture in their own language, and where indigenous knowledge is valued equally with Western academic traditions.' },
            { icon: Heart, title: 'Values', text: 'Ubuntu · Preservation · Accessibility · Community · Excellence · Language Justice · Author Dignity · Institutional Partnership' },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="bg-charcoal-50 rounded-xl p-6 border border-charcoal-100 border-l-4 border-l-gold">
              <Icon size={22} className="text-gold mb-3" />
              <h3 className="font-display font-bold text-charcoal text-lg mb-2">{title}</h3>
              <p className="text-charcoal-600 font-sans text-sm leading-relaxed">{text}</p>
            </div>
          ))}
        </div>

        {/* What we do */}
        <section className="mb-16">
          <h2 className="font-display font-bold text-charcoal text-2xl mb-6">What We Do</h2>
          <div className="space-y-4">
            {[
              { title: 'Digital Library Platform', desc: 'A subscription-based reading platform for institutions, providing access to curated collections of African indigenous literature in all 11 official South African languages.' },
              { title: 'Archive Digitization', desc: 'We work with municipalities, libraries, and community archives to digitize local heritage materials — oral histories, municipal records, community documents.' },
              { title: 'Author Publishing', desc: 'A publishing pipeline for authors writing in indigenous languages, offering editorial support, digital formatting, and distribution to our institutional network.' },
              { title: 'Educational Partnerships', desc: 'Curriculum-aligned collections for primary and secondary schools, supporting mother-tongue literacy in all 11 official languages.' },
            ].map(({ title, desc }) => (
              <div key={title} className="flex gap-4 p-4 bg-white border border-charcoal-100 rounded-xl hover:shadow-sm transition-shadow">
                <div className="w-2 bg-gold rounded-full shrink-0" />
                <div>
                  <h3 className="font-sans font-semibold text-charcoal text-sm mb-1">{title}</h3>
                  <p className="text-charcoal-500 font-sans text-sm leading-relaxed">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Contact CTA */}
        <div className="bg-charcoal rounded-2xl p-8 text-center border-4 border-gold/30">
          <div className="w-10 h-1 bg-gold mx-auto mb-4" />
          <h2 className="text-white font-display font-bold text-2xl mb-3">Get Involved</h2>
          <p className="text-charcoal-300 font-body text-base mb-6">Whether you're a library, author, municipality, or just passionate about African literature — we'd love to hear from you.</p>
          <a href="mailto:andisomagoso@gmail.com" className="btn-primary inline-block text-sm">Contact AMAGOSO</a>
        </div>
      </div>
    </motion.div>
  )
}

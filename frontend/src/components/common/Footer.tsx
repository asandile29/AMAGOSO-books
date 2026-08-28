import { Link } from 'react-router-dom'
import { BookOpen, Mail, Phone, MapPin, Facebook, Twitter, Instagram, Linkedin } from 'lucide-react'

export default function Footer() {
  return (
    <footer className="bg-charcoal text-charcoal-300 border-t-4 border-gold">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 mb-12">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-9 h-9 bg-gold rounded-lg flex items-center justify-center">
                <BookOpen size={20} className="text-charcoal" />
              </div>
              <div>
                <div className="text-white font-display font-bold text-base leading-tight">AMAGOSO HOLDINGS</div>
                <div className="text-gold text-xs font-sans tracking-wider">DIGITAL LIBRARY</div>
              </div>
            </div>
            <p className="text-sm font-body leading-relaxed text-charcoal-400 mb-5">
              Preserving and celebrating African indigenous literature across all 11 South African official languages. Rooted in knowledge, growing Africa's stories.
            </p>
            <div className="flex gap-3">
              {[Facebook, Twitter, Instagram, Linkedin].map((Icon, i) => (
                <a key={i} href="#" className="w-8 h-8 rounded-lg bg-white/5 hover:bg-gold hover:text-charcoal text-charcoal-400 flex items-center justify-center transition-all duration-200">
                  <Icon size={14} />
                </a>
              ))}
            </div>
          </div>

          {/* Platform */}
          <div>
            <h4 className="text-white font-display font-semibold mb-4 text-base">Platform</h4>
            <ul className="space-y-2.5">
              {[
                { label: 'Browse Books', path: '/browse' },
                { label: 'Language Collections', path: '/languages' },
                { label: 'Genres', path: '/genres' },
                { label: 'For Libraries', path: '/libraries' },
                { label: 'Pricing', path: '/pricing' },
                { label: 'About AMAGOSO', path: '/about' },
              ].map((l) => (
                <li key={l.path}>
                  <Link to={l.path} className="text-sm hover:text-gold transition-colors font-sans">{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          {/* For Institutions */}
          <div>
            <h4 className="text-white font-display font-semibold mb-4 text-base">For Institutions</h4>
            <ul className="space-y-2.5">
              {[
                'Public Libraries',
                'Universities',
                'Schools & Colleges',
                'Municipalities',
                'Government Archives',
                'Cultural Institutions',
              ].map((item) => (
                <li key={item}>
                  <span className="text-sm font-sans hover:text-gold cursor-pointer transition-colors">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-white font-display font-semibold mb-4 text-base">Contact</h4>
            <ul className="space-y-3">
              <li className="flex items-start gap-3">
                <Mail size={15} className="text-gold mt-0.5 shrink-0" />
                <a href="mailto:andisomagoso@gmail.com" className="text-sm hover:text-gold transition-colors font-sans">andisomagoso@gmail.com</a>
              </li>
              <li className="flex items-start gap-3">
                <Phone size={15} className="text-gold mt-0.5 shrink-0" />
                <a href="tel:0699827386" className="text-sm hover:text-gold transition-colors font-sans">069 982 7386</a>
              </li>
              <li className="flex items-start gap-3">
                <MapPin size={15} className="text-gold mt-0.5 shrink-0" />
                <span className="text-sm font-sans">Durban, KwaZulu-Natal<br />South Africa</span>
              </li>
            </ul>
            <div className="mt-6 p-3 bg-white/5 rounded-lg border border-gold/20">
              <p className="text-xs text-gold font-sans font-semibold mb-1">Library Partnership Demo</p>
              <p className="text-xs text-charcoal-400 font-sans">Request a demo for your institution</p>
              <a href="mailto:andisomagoso@gmail.com?subject=Library Partnership Demo Request" className="mt-2 block text-center bg-gold text-charcoal text-xs font-semibold py-1.5 rounded-md hover:bg-gold-600 transition-colors">
                Request Demo
              </a>
            </div>
          </div>
        </div>

        {/* Bottom */}
        <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row justify-between items-center gap-4">
          <p className="text-xs text-charcoal-500 font-sans">© 2026 AMAGOSO HOLDINGS (PTY) LTD. All rights reserved.</p>
          <div className="flex gap-4 text-xs text-charcoal-500 font-sans">
            <span className="hover:text-gold cursor-pointer transition-colors">Privacy Policy</span>
            <span className="hover:text-gold cursor-pointer transition-colors">Terms of Use</span>
            <span className="hover:text-gold cursor-pointer transition-colors">POPIA Compliance</span>
          </div>
        </div>
      </div>
    </footer>
  )
}

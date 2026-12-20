/** @type {import('tailwindcss').Config} */
// Amagoso design tokens: warm near-black surfaces, burnished copper accent, cream pages.
// Playfair Display / DM Sans / Source Serif 4. Legacy names (charcoal, gold, brown.*) map onto this palette.
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // surfaces
        base: '#FFFFFF',
        parchment: '#FFFFFF', // page background (white)
        cream: { DEFAULT: '#F7F6F3', deep: '#EFEDE8' }, // quiet off-white section ground
        sand: '#E8E4DE', // hairlines and borders
        secondary: '#FBF7F1',
        heading: '#16100B',
        background: '#FFFFFF',
        'border-color': '#E6D8C4',
        'section-bg': '#F6EFE6',
        'sidebar-shadow': '#16100B40',
        // brand: warm near-black with burnished copper
        ink: { DEFAULT: '#16100B', soft: '#221911' },
        copper: {
          DEFAULT: '#B8743D',
          50: '#FBF3EC', 100: '#F4E2D1', 200: '#E8C3A2', 300: '#D9A174', 400: '#C8864F',
          500: '#B8743D', 600: '#9A5E2E', 700: '#7C4A23', 800: '#5E371A', 900: '#3F2411',
        },
        // warm near-black text scale
        charcoal: {
          DEFAULT: '#16100B',
          50: '#F6F1EB', 100: '#EAE2D8', 200: '#D6CBBF', 300: '#B3A496', 400: '#8C7A6B',
          500: '#66544A', 600: '#4A3A2C', 700: '#33261B', 800: '#221911', 900: '#16100B',
        },
        // accent (name kept from the original design): copper
        gold: {
          DEFAULT: '#B8743D',
          50: '#FBF3EC', 100: '#F4E2D1', 200: '#E8C3A2', 300: '#D9A174', 400: '#C8864F',
          500: '#B8743D', 600: '#9A5E2E', 700: '#7C4A23', 800: '#5E371A', 900: '#3F2411',
        },
        brown: {
          dark: '#120D09', // primary dark surface: navbar, heroes, footer, sidebar
          rich: '#1F1610',
          terracotta: '#B8743D',
          ivory: '#F6EFE6',
          warm: '#FBF7F1',
          border: '#E6D8C4',
        },
      },
      fontFamily: {
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        body: ['"DM Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        sans: ['"DM Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Source Serif 4"', 'Georgia', 'serif'],
      },
      fontSize: {
        'display-xl': ['clamp(2.75rem, 1.8rem + 4.2vw, 5.5rem)', { lineHeight: '1.02', letterSpacing: '-0.015em' }],
        'display-lg': ['clamp(2.25rem, 1.7rem + 2.4vw, 3.75rem)', { lineHeight: '1.06', letterSpacing: '-0.01em' }],
        'display-md': ['clamp(1.75rem, 1.45rem + 1.3vw, 2.5rem)', { lineHeight: '1.12' }],
      },
      letterSpacing: { eyebrow: '0.22em' },
      borderRadius: { xl: '0.75rem', '2xl': '0.875rem', '3xl': '1.25rem' },
      boxShadow: {
        soft: '0 1px 2px rgba(22,16,11,0.05), 0 4px 12px -6px rgba(22,16,11,0.10)',
        lift: '0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -4px rgba(0,0,0,0.1)',
        book: '0 1px 2px rgba(0,0,0,0.12), 0 12px 24px -10px rgba(0,0,0,0.45), inset 3px 0 0 rgba(255,255,255,0.08)',
      },
      animation: {
        'fade-in': 'fadeIn 0.6s ease-out',
        'slide-up': 'slideUp 0.5s ease-out',
        shimmer: 'shimmer 1.5s infinite',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideUp: { '0%': { opacity: '0', transform: 'translateY(20px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        shimmer: { '0%': { backgroundPosition: '-200px 0' }, '100%': { backgroundPosition: 'calc(200px + 100%) 0' } },
      },
    },
  },
  plugins: [],
}

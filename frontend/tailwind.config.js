/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Blueprint tokens (theme.json palette)
        base: '#FFFFFF',
        secondary: '#FFFFF3',
        heading: '#000000',
        background: '#FFFFFF',
        'border-color': '#00000040',
        'section-bg': '#0000000f',
        'sidebar-shadow': '#00000040',
        // Legacy aliases remapped to the blueprint palette, kept so existing components stay in sync
        charcoal: {
          DEFAULT: '#392510',
          50: '#F1EDE8',
          100: '#E0D6CB',
          200: '#C7B6A2',
          300: '#A88F73',
          400: '#7C6248',
          500: '#5F4A34',
          600: '#4A3826',
          700: '#3F2F1E',
          800: '#2E2013',
          900: '#241708',
        },
        gold: {
          DEFAULT: '#B08A57',
          50: '#F8F1E7',
          100: '#F0E2CC',
          200: '#E3C8A0',
          300: '#D5AF78',
          400: '#C49760',
          500: '#B08A57',
          600: '#8C6A42',
          700: '#6A4F31',
          800: '#4B3823',
          900: '#312317',
        },
        brown: {
          dark: '#392510',
          rich: '#5A3825',
          terracotta: '#9A5A3A',
          ivory: '#FFFFF3',
          warm: '#FFFDF8',
          border: '#00000040',
        },
      },
      fontFamily: {
        display: ['"Poppins"', 'Georgia', 'serif'],
        body: ['"Poppins"', 'system-ui', 'sans-serif'],
        sans: ['"Poppins"', 'system-ui', 'sans-serif'],
        poppins: ['"Poppins"', 'sans-serif'],
        inter: ['"Inter"', 'sans-serif'],
        lora: ['"Lora"', 'serif'],
        lato: ['"Lato"', 'sans-serif'],
        roboto: ['"Roboto"', 'sans-serif'],
      },
      fontSize: {
        'body-text': '17px',
        'extra-small': '14px',
        small: '16px',
        medium: '18px',
        regular: '22px',
        large: '26px',
        'extra-large': '32px',
        big: 'clamp(1.875rem, 1.725rem + 0.75vw, 2.625rem)',
        huge: 'clamp(40px, calc(2.25rem + ((1vw - 3.2px) * 2.375)), 74px)',
        gigantic: 'clamp(42px, calc(2.625rem + ((1vw - 3.2px) * 2.75)), 86px)',
        'banner-title': 'clamp(2rem, 1.6rem + 2vw, 4rem)',
      },
      animation: {
        'fade-in': 'fadeIn 0.6s ease-out',
        'slide-up': 'slideUp 0.5s ease-out',
        'shimmer': 'shimmer 1.5s infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200px 0' },
          '100%': { backgroundPosition: 'calc(200px + 100%) 0' },
        },
      },
    },
  },
  plugins: [],
}

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        charcoal: {
          DEFAULT: '#211C18',
          50: '#F5F1EC',
          100: '#E5DED5',
          200: '#D2C8BC',
          300: '#B7A89A',
          400: '#8E7E72',
          500: '#756B63',
          600: '#5A4A3E',
          700: '#46382D',
          800: '#2E2722',
          900: '#211C18',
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
          dark: '#3B2418',
          rich: '#5A3825',
          terracotta: '#9A5A3A',
          ivory: '#F7F3EA',
          warm: '#FFFDF8',
          border: '#E5DED5',
        },
      },
      fontFamily: {
        display: ['"DM Serif Display"', 'Georgia', 'serif'],
        body: ['"Inter"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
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

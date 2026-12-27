/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        fern: {
          50: '#f3f7f4',
          100: '#ebf0ec',
          200: '#d4e1d8',
          500: '#206a47',
          600: '#1b5e3f',
          700: '#154b32',
        },
        rose: {
          50: '#fff1f3',
          100: '#ffe4e8',
          200: '#fecdd6',
          300: '#fda4b6',
          400: '#fb718d',
          500: '#e14b66',
          600: '#c93450',
          700: '#be1241',
        },
        lavender: {
          50: '#f6f4ff',
          100: '#ede9fe',
          200: '#ddd6fe',
          300: '#c4b5fd',
          400: '#a78bfa',
          500: '#8b5cf6',
        },
        blush: {
          50: '#fafaf9',
          100: '#f5f6f4',
          200: '#e8eae6',
        },
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"Inter"',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.25rem',
        '4xl': '1.75rem',
      },
      boxShadow: {
        soft: '0 2px 12px rgba(15, 23, 42, 0.04)',
        card: '0 1px 3px rgba(15, 23, 42, 0.03), 0 4px 16px rgba(15, 23, 42, 0.025)',
        glow: '0 8px 28px rgba(27, 94, 63, 0.14)',
      },
      animation: {
        'pulse-heart': 'pulseHeart 1.8s ease-in-out infinite',
        float: 'float 4s ease-in-out infinite',
      },
      keyframes: {
        pulseHeart: {
          '0%, 100%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.12)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-5px)' },
        },
      },
    },
  },
  plugins: [],
};

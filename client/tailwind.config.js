/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Cormorant Garamond"', '"Playfair Display"', '"Palatino Linotype"', 'Palatino', 'Georgia', 'serif'],
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif']
      },
      colors: {
        parchment: {
          50: '#FDFAF5',
          100: '#F7F1E5',
          200: '#ECE1CE',
          300: '#DAC9AC',
          400: '#C3AC88'
        },
        crimson: {
          50: '#FBF3F4',
          100: '#F5E1E3',
          500: '#9B2C35',
          600: '#7E1F27',
          700: '#64171E',
          800: '#4E1117',
          900: '#3B0C10'
        },
        gold: {
          100: '#F7EED7',
          300: '#DFC384',
          500: '#B88A2E',
          600: '#9A7222',
          700: '#7B5917'
        },
        ink: {
          900: '#1F1916',
          800: '#2E2520',
          700: '#463932',
          500: '#6E5F55',
          400: '#948377'
        }
      }
    }
  },
  plugins: []
};

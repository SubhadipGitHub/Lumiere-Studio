/** @type {import('tailwindcss').Config} */
export default {
  // Class names are found by scanning these files, including full class strings inside JS
  // (e.g. SELECT_STYLES in src/ui/controls.js). Never build class names by concatenation.
  content: ['./index.html', './src/**/*.js'],
  theme: {
    extend: {
      colors: {
        cream: '#FAF7F2',
        sand: '#F2ECE1',
        champagne: '#B48A5A',
        champagneLight: '#D4AF37',
        charcoal: '#1C1917',
        warmGray: '#6E655F',
        roseTint: '#E8CFC9'
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'sans-serif'],
        serif: ['"Cormorant Garamond"', 'serif'],
        playfair: ['"Playfair Display"', 'serif'],
        cinzel: ['"Cinzel"', 'serif'],
        script: ['"Great Vibes"', 'cursive'],
        pinyon: ['"Pinyon Script"', 'cursive'],
        bengali: ['"Noto Serif Bengali"', 'serif']
      }
    }
  }
};

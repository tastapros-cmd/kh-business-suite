/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Kantumruy Pro"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        mint: { DEFAULT: '#E6F5EC', 200: '#CBEAD7', 500: '#3F8F62', 700: '#1E7A46' },
        lavender: { DEFAULT: '#EEEAFE', 200: '#DDD4FC', 500: '#7C5CF0', 700: '#5B3FD1' },
        peach: { DEFAULT: '#FCEFE9', 200: '#F8DACD', 500: '#E57A54', 700: '#B84B27' },
        cloud: { DEFAULT: '#F6F7F9', 200: '#EAECEF', 500: '#7E8594' },
        charcoal: { DEFAULT: '#141519', 700: '#262830', 500: '#6E7482' },
      },
      borderRadius: { bento: '26px' },
      boxShadow: {
        soft: '0 1px 2px rgba(20,21,25,0.03), 0 8px 24px rgba(20,21,25,0.03)',
      },
    },
  },
  plugins: [],
};

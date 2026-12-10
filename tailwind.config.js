/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Kantumruy Pro"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        canvas: '#F4F6FA',
        mint: { DEFAULT: '#EAF6EF', 200: '#CBE8D8', 500: '#2E8555', 700: '#1B6B3F' },
        lavender: { DEFAULT: '#EFEAFC', 100: '#F3F0FD', 200: '#DDD6FA', 500: '#6548E2', 700: '#4C32B8' },
        peach: { DEFAULT: '#FCF0EA', 200: '#F5D8C8', 500: '#D96B45', 700: '#A94523' },
        cloud: { DEFAULT: '#EEF0F6', 200: '#E2E6EF', 500: '#767E8F' },
        charcoal: { DEFAULT: '#151720', 700: '#252938', 500: '#687082' },
      },
      borderRadius: { bento: '26px' },
      boxShadow: {
        soft: 'inset 0 1px 0 rgba(255,255,255,0.95), 0 10px 26px -12px rgba(18,22,38,0.07), 0 2px 6px -1px rgba(18,22,38,0.03)',
        key: '0 2px 0 rgba(18,22,38,0.055), 0 4px 10px -2px rgba(18,22,38,0.05), inset 0 1px 0 #FFFFFF',
        well: 'inset 0 2px 4px rgba(18,22,38,0.055), inset 0 -1px 0 rgba(255,255,255,0.88)',
      },
    },
  },
  plugins: [],
};

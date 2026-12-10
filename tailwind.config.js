/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Kantumruy Pro"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        canvas: '#F7F5F2',
        coral: { DEFAULT: '#F4794B', 50: '#FFF3ED', 100: '#FCE4D8', 500: '#F4794B', 600: '#EA6E42', 700: '#C85229' },
        amber: { DEFAULT: '#F5A345', 50: '#FFF7EB', 100: '#FDE8C9', 500: '#F5A345', 600: '#E8922F' },
        mint: { DEFAULT: '#EAF7F1', 200: '#BCEAE2', 500: '#2E8B63', 700: '#1A6E4A' },
        lavender: { DEFAULT: '#FFF4EC', 100: '#FFF7F2', 200: '#FBDCC8', 500: '#F4794B', 700: '#C85229' },
        peach: { DEFAULT: '#FCE4D8', 200: '#F8CEB8', 500: '#EA734A', 700: '#B84B27' },
        cloud: { DEFAULT: '#F5F4F1', 200: '#E8E5DF', 500: '#6D7480' },
        charcoal: { DEFAULT: '#22272E', 700: '#353C47', 500: '#68707C' },
      },
      borderRadius: { bento: '18px' },
      boxShadow: {
        soft: '0 3px 14px rgba(34, 39, 46, 0.055), 0 1px 3px rgba(34, 39, 46, 0.03)',
        pill: '0 4px 10px rgba(244, 121, 75, 0.28)',
      },
    },
  },
  plugins: [],
};

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: { extend: { fontFamily: { sans: ['Manrope', 'system-ui', 'sans-serif'] } } },
  plugins: [],
}

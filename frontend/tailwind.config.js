/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: { extend: { colors: { zfa: { ink: '#10120f', panel: '#171a16', lime: '#c4f45b' } }, fontFamily: { display: ['Space Grotesk', 'sans-serif'], sans: ['DM Sans', 'sans-serif'] } } },
  plugins: []
};

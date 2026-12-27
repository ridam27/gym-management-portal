/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './app/**/*.{js,jsx}',
    './components/**/*.{js,jsx}',
    './lib/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      colors: {
        obsidian: '#0A0A0B',
        charcoal: '#141518',
        graphite: '#1E2025',
        borderdark: '#2A2D34',
        accent: {
          DEFAULT: '#E11D48',
          hover: '#BE123C',
          soft: 'rgba(225, 29, 72, 0.14)',
        },
      },
    },
  },
  plugins: [],
};

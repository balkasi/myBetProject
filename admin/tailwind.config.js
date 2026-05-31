/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx}', './components/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg:        '#0D1B2A',
        card:      '#141C27',
        teal:      '#00D4AA',
        amber:     '#F5A623',
        primary:   '#E8EDF2',
        secondary: '#6B7A8D',
        border:    '#1E2D3D',
        green:     '#27AE60',
        red:       '#E74C3C',
        locked:    '#4A5568',
      },
      fontFamily: { sans: ['Inter', 'sans-serif'] },
    },
  },
  plugins: [],
};

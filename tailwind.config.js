/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        // Surfaces
        bg: {
          DEFAULT: '#0b1220', // app background
          card: '#1a2a40', // primary card surface
          elevated: '#243750', // elevated surface (badges, set pills inactive)
        },
        border: {
          subtle: '#2a3a55',
        },
        // Text
        ink: {
          DEFAULT: '#ffffff',
          muted: '#9ab3c7',
          dim: '#6b7d92',
          faint: '#4b5c70',
        },
        // Accents
        teal: {
          start: '#0a7ea4',
          end: '#0fb6e0',
        },
        ai: {
          start: '#8b5cf6',
          end: '#a78bfa',
        },
        streak: {
          start: '#f97316',
          end: '#fb923c',
        },
        success: {
          DEFAULT: '#22c55e',
          bright: '#5cd87b',
        },
        danger: {
          DEFAULT: '#f87171',
        },
      },
    },
  },
  plugins: [],
};

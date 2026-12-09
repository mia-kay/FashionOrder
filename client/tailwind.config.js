/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        atelier: {
          ivory: '#FDFBF7',
          cream: '#F8F5EE',
          canvas: '#FAF6F0',
          sand: '#EFE9DF',
          taupe: {
            light: '#E5DDD0',
            DEFAULT: '#D4C7B5',
            dark: '#9E8E7A',
          },
          stone: {
            border: '#EAE3DB',
            dark: '#D4C7B8',
          },
          champagne: {
            DEFAULT: '#FED7B8',
            soft: '#FDF2E9',
            muted: '#EBDDCB',
          },
          gold: {
            DEFAULT: '#C5A059',
            light: '#DFCA95',
            dark: '#9A7A3A',
          },
          espresso: {
            DEFAULT: '#1C1917',
            muted: '#57534E',
            light: '#8C8175',
          },
          burgundy: {
            light: '#8C2A3E',
            DEFAULT: '#670626',
            dark: '#4D0E1D',
            soft: '#FAF0F2',
          },
          oxblood: {
            DEFAULT: '#670626',
            dark: '#4A0E17',
            light: '#8A283C',
            soft: '#F9EBEF',
          },
          sage: {
            soft: '#F0F4F1',
            DEFAULT: '#3F6146',
          },
          amber: {
            soft: '#FAF4E8',
            DEFAULT: '#9A6420',
          },
          rose: {
            soft: '#FDF1F1',
            DEFAULT: '#9C2E2E',
          },
        },
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Playfair Display', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'atelier': '0 4px 20px -2px rgba(35, 27, 21, 0.05), 0 2px 6px -1px rgba(35, 27, 21, 0.03)',
        'atelier-card': '0 10px 30px -5px rgba(35, 27, 21, 0.06), 0 4px 10px -2px rgba(35, 27, 21, 0.02)',
        'atelier-glass': '0 8px 32px 0 rgba(103, 6, 38, 0.05), 0 2px 8px 0 rgba(35, 27, 21, 0.04)',
        'atelier-glass-hover': '0 12px 40px -4px rgba(103, 6, 38, 0.12), 0 4px 12px 0 rgba(35, 27, 21, 0.06)',
      },
    },
  },
  plugins: [],
}


import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#102C3A',
          deep: '#0B1F2A',
          light: '#1A4053',
        },
        tealbrand: {
          DEFAULT: '#087F8C',
          dark: '#066671',
          soft: '#E6F4F5',
        },
        indigoaccent: {
          DEFAULT: '#6553C6',
          dark: '#4F3EB0',
          soft: '#F0EEFB',
        },
        goldaccent: {
          DEFAULT: '#C6A35A',
          dark: '#A5833B',
          soft: '#FBF6EA',
        },
        surface: {
          DEFAULT: '#F4F7FA',
          card: '#FFFFFF',
          border: '#E2E8F0',
        },
      },
      fontFamily: {
        sans: [
          '"Plus Jakarta Sans"',
          'system-ui',
          '-apple-system',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
      },
      boxShadow: {
        soft: '0 8px 30px -12px rgba(16, 44, 58, 0.10)',
        card: '0 1px 2px rgba(16, 44, 58, 0.04), 0 8px 24px -16px rgba(16, 44, 58, 0.12)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.25rem',
      },
    },
  },
  plugins: [],
} satisfies Config;

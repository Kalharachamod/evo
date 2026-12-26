/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Poppins', 'system-ui', 'Segoe UI', 'Noto Sans Sinhala', 'Noto Sans Tamil', 'Nirmala UI', 'Iskoola Pota', 'Latha', 'sans-serif'],
      },
      colors: {
        forest: {
          50: '#f1f8f2',
          100: '#ddefe0',
          200: '#bcdfc3',
          300: '#8fc89c',
          400: '#5daa6f',
          500: '#3a8f50',
          600: '#1f7a3d',
          700: '#1a6233',
          800: '#154d2b',
          900: '#0d3b26',
          950: '#082619',
        },
        holo: { 400: '#3ef0c0', 500: '#19d6a4', 600: '#0fb08a' },
        sev: { low: '#2f9e4f', medium: '#e8a317', high: '#e0483e' },
      },
      boxShadow: {
        card: '0 1px 2px rgba(16,40,24,.05), 0 4px 16px rgba(16,40,24,.06)',
        glow: '0 0 24px rgba(62,240,192,.45)',
      },
      keyframes: {
        spinSlow: { to: { transform: 'rotate(360deg)' } },
        pulseRing: {
          '0%': { transform: 'scale(.95)', opacity: '.7' },
          '100%': { transform: 'scale(1.25)', opacity: '0' },
        },
        scanline: {
          '0%, 100%': { top: '0%' },
          '50%': { top: 'calc(100% - 4px)' },
        },
        talk: {
          '0%, 100%': { transform: 'scale(1.08) translateY(0)' },
          '30%': { transform: 'scale(1.085) translateY(-0.6%)' },
          '60%': { transform: 'scale(1.08) translateY(0.4%)' },
        },
        fadeUp: {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'none' },
        },
      },
      animation: {
        scan: 'scanline 1.6s ease-in-out infinite',
        talk: 'talk .42s ease-in-out infinite',
        'fade-up': 'fadeUp .35s ease-out both',
        'spin-slow': 'spinSlow 14s linear infinite',
        'spin-slower': 'spinSlow 24s linear infinite reverse',
        'spin-fast': 'spinSlow 2.2s linear infinite',
        'spin-fast-rev': 'spinSlow 3.5s linear infinite reverse',
        'pulse-ring': 'pulseRing 1.6s ease-out infinite',
      },
    },
  },
  plugins: [],
};

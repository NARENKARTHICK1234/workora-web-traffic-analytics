/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#040814',
          900: '#070D1F',
          850: '#0B132B',
          800: '#101A38',
          700: '#1A284F',
        },
        cyan: {
          glow: '#06B6D4',
          bright: '#22D3EE',
        },
        violet: {
          glow: '#8B5CF6',
          bright: '#A78BFA',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      boxShadow: {
        glass: '0 8px 32px rgba(2, 6, 23, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
        cyan: '0 0 28px rgba(6, 182, 212, 0.18)',
        purple: '0 0 28px rgba(139, 92, 246, 0.18)',
      },
      keyframes: {
        pulseSoft: {
          '0%, 100%': { opacity: 0.55 },
          '50%': { opacity: 1 },
        },
        gradientShift: {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
      },
      animation: {
        'pulse-soft': 'pulseSoft 3.2s ease-in-out infinite',
        'gradient-shift': 'gradientShift 12s ease infinite',
      },
    },
  },
  plugins: [],
}

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        arcade: ['"Press Start 2P"', 'monospace'],
        display: ['"Rajdhani"', 'sans-serif'],
        body: ['"Exo 2"', 'sans-serif'],
      },
      colors: {
        arcade: {
          bg:      '#0a0a1a',
          card:    '#12122a',
          border:  '#1e1e4a',
          neon:    '#00f5ff',
          yellow:  '#ffd700',
          pink:    '#ff2d78',
          green:   '#39ff14',
          purple:  '#bf5fff',
          orange:  '#ff8c00',
        },
      },
      boxShadow: {
        neon:   '0 0 10px #00f5ff, 0 0 30px rgba(0,245,255,0.3)',
        yellow: '0 0 10px #ffd700, 0 0 30px rgba(255,215,0,0.3)',
        pink:   '0 0 10px #ff2d78, 0 0 30px rgba(255,45,120,0.3)',
        green:  '0 0 10px #39ff14, 0 0 30px rgba(57,255,20,0.3)',
        purple: '0 0 10px #bf5fff, 0 0 30px rgba(191,95,255,0.3)',
      },
      animation: {
        'pulse-neon': 'pulseNeon 2s ease-in-out infinite',
        'float':      'float 3s ease-in-out infinite',
        'scanline':   'scanline 8s linear infinite',
      },
      keyframes: {
        pulseNeon: {
          '0%,100%': { opacity: '1' },
          '50%':     { opacity: '0.6' },
        },
        float: {
          '0%,100%': { transform: 'translateY(0)' },
          '50%':     { transform: 'translateY(-8px)' },
        },
        scanline: {
          '0%':   { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(100vh)' },
        },
      },
    },
  },
  plugins: [],
}

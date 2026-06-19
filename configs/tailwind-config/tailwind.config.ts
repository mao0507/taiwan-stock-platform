import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    '../../apps/*/src/**/*.{vue,ts}',
    '../../packages/*/src/**/*.{vue,ts}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        up: {
          DEFAULT: '#E84747',
          soft: 'rgba(232, 71, 71, 0.09)',
          mid: 'rgba(232, 71, 71, 0.18)',
        },
        down: {
          DEFAULT: '#1FA99E',
          soft: 'rgba(31, 169, 158, 0.09)',
          mid: 'rgba(31, 169, 158, 0.18)',
        },
        brand: {
          blue: '#1A6CF5',
          amber: '#D97706',
          purple: '#7C3AED',
          green: '#059669',
        },
      },
      fontFamily: {
        sans: ['Noto Sans TC', 'sans-serif'],
        mono: ['DM Mono', 'monospace'],
        display: ['Syne', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

export default config

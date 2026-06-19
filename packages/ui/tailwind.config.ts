import baseConfig from '@taiwan-stock/tailwind-config'
import type { Config } from 'tailwindcss'

export default {
  ...baseConfig,
  content: ['./src/**/*.{vue,ts}'],
} satisfies Config

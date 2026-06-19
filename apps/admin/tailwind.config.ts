import baseConfig from '@taiwan-stock/tailwind-config'
import type { Config } from 'tailwindcss'

export default {
  ...baseConfig,
  content: [
    './index.html',
    './src/**/*.{vue,ts}',
    '../../packages/ui/src/**/*.{vue,ts}',
  ],
} satisfies Config

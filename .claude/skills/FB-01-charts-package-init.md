---
name: FB-01-charts-package-init
description: 初始化前端圖表套件（packages/charts），整合 TradingView Lightweight Charts 與 ECharts，建立 useTradingViewChart / useECharts composable，設定共用 ECharts 主題（台股紅漲綠跌色系）。需在 FA-01 完成後執行。
---

# FB-01｜圖表套件初始化

## 角色
前端工程師 B — 圖表 + 主站核心頁面

## 輸入
- FA-01 完成（Monorepo 骨架）
- FA-02 完成（DailyQuote、Institutional、Margin 型別）

## 輸出
- `packages/charts` 完整設定
- `useTradingViewChart` composable
- `useECharts` composable
- 共用 ECharts 主題

---

## 目錄結構

```
packages/charts/
├── package.json
├── tsconfig.json
└── src/
    ├── index.ts
    ├── composables/
    │   ├── useTradingViewChart.ts
    │   └── useECharts.ts
    └── theme/
        └── echarts-theme.ts
```

---

## 執行步驟

### Step 1｜package.json + tsconfig.json

```json
// packages/charts/package.json
{
  "name": "@taiwan-stock/charts",
  "version": "0.0.0",
  "private": true,
  "exports": {
    ".": "./src/index.ts"
  },
  "scripts": {
    "type-check": "tsc --noEmit"
  },
  "dependencies": {
    "lightweight-charts": "^4.2.0",
    "echarts": "^5.5.0",
    "vue": "^3.4.0",
    "@taiwan-stock/types": "workspace:*"
  },
  "devDependencies": {
    "@taiwan-stock/tsconfig": "workspace:*",
    "typescript": "^5.4.0"
  }
}
```

```json
// packages/charts/tsconfig.json
{
  "extends": "@taiwan-stock/tsconfig/vue",
  "include": ["src/**/*"],
  "exclude": ["node_modules"]
}
```

---

### Step 2｜theme/echarts-theme.ts（台股色系主題）

```typescript
// packages/charts/src/theme/echarts-theme.ts

/** 台股色系（漲紅跌綠，台灣習慣）*/
export const STOCK_COLORS = {
  up: '#E84747',
  upSoft: 'rgba(232, 71, 71, 0.12)',
  upMid: 'rgba(232, 71, 71, 0.25)',
  down: '#1FA99E',
  downSoft: 'rgba(31, 169, 158, 0.12)',
  downMid: 'rgba(31, 169, 158, 0.25)',
  flat: '#8B919E',
  grid: '#ECEEF1',
  text: '#474C56',
  textLight: '#8B919E',
  blue: '#1A6CF5',
  blueSoft: 'rgba(26, 108, 245, 0.1)',
} as const

/** 共用 ECharts baseOption（所有圖表繼承）*/
export const BASE_ECHARTS_OPTION = {
  animation: true,
  animationDuration: 400,
  backgroundColor: 'transparent',
  textStyle: {
    fontFamily: "'Noto Sans TC', sans-serif",
    color: STOCK_COLORS.text,
    fontSize: 12,
  },
  grid: {
    top: 16,
    right: 16,
    bottom: 40,
    left: 60,
    containLabel: false,
  },
  xAxis: {
    type: 'category',
    axisLine: { lineStyle: { color: STOCK_COLORS.grid } },
    axisTick: { show: false },
    axisLabel: {
      color: STOCK_COLORS.textLight,
      fontSize: 11,
      margin: 8,
    },
    splitLine: { show: false },
  },
  yAxis: {
    type: 'value',
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: {
      color: STOCK_COLORS.textLight,
      fontSize: 11,
      margin: 8,
    },
    splitLine: { lineStyle: { color: STOCK_COLORS.grid, type: 'dashed' } },
  },
  tooltip: {
    trigger: 'axis',
    backgroundColor: '#1C2833',
    borderColor: 'transparent',
    textStyle: { color: '#fff', fontSize: 12 },
    axisPointer: {
      type: 'cross',
      crossStyle: { color: STOCK_COLORS.textLight },
      lineStyle: { color: STOCK_COLORS.grid, type: 'dashed' },
    },
  },
} as const

/** 法人圖表顏色 */
export const INSTITUTIONAL_COLORS = {
  buy: STOCK_COLORS.up,
  sell: STOCK_COLORS.down,
  cumulative: STOCK_COLORS.blue,
}

/** 融資融券圖表顏色 */
export const MARGIN_COLORS = {
  margin: STOCK_COLORS.up,
  short: STOCK_COLORS.down,
  increase: STOCK_COLORS.upSoft,
  decrease: STOCK_COLORS.downSoft,
}
```

---

### Step 3｜composables/useTradingViewChart.ts

```typescript
// packages/charts/src/composables/useTradingViewChart.ts
import { ref, onMounted, onUnmounted, type Ref } from 'vue'
import {
  createChart,
  type IChartApi,
  type ISeriesApi,
  type ChartOptions,
  type DeepPartial,
} from 'lightweight-charts'
import { STOCK_COLORS } from '../theme/echarts-theme'

/** TradingView 台股色系預設選項 */
const TV_DEFAULT_OPTIONS: DeepPartial<ChartOptions> = {
  layout: {
    background: { color: 'transparent' },
    textColor: STOCK_COLORS.text,
    fontSize: 12,
    fontFamily: "'DM Mono', monospace",
  },
  grid: {
    vertLines: { color: STOCK_COLORS.grid },
    horzLines: { color: STOCK_COLORS.grid },
  },
  crosshair: {
    mode: 1, // CrosshairMode.Magnet
  },
  rightPriceScale: {
    borderColor: STOCK_COLORS.grid,
    scaleMargins: { top: 0.1, bottom: 0.1 },
  },
  timeScale: {
    borderColor: STOCK_COLORS.grid,
    timeVisible: false,
    secondsVisible: false,
  },
  handleScroll: { mouseWheel: true, pressedMouseMove: true },
  handleScale: { mouseWheel: true, pinch: true },
}

interface UseTradingViewChartReturn {
  chartContainer: Ref<HTMLElement | null>
  chart: Ref<IChartApi | null>
  isReady: Ref<boolean>
  resize: () => void
}

export function useTradingViewChart(
  options: DeepPartial<ChartOptions> = {},
): UseTradingViewChartReturn {
  const chartContainer = ref<HTMLElement | null>(null)
  const chart = ref<IChartApi | null>(null)
  const isReady = ref(false)

  let resizeObserver: ResizeObserver | null = null

  function resize(): void {
    if (chart.value && chartContainer.value) {
      const { clientWidth, clientHeight } = chartContainer.value
      if (clientWidth > 0 && clientHeight > 0) {
        chart.value.applyOptions({ width: clientWidth, height: clientHeight })
      }
    }
  }

  onMounted(() => {
    if (!chartContainer.value) return

    // 合併選項
    chart.value = createChart(chartContainer.value, {
      ...TV_DEFAULT_OPTIONS,
      ...options,
      width: chartContainer.value.clientWidth,
      height: chartContainer.value.clientHeight || 300,
    })

    isReady.value = true

    // 監聽容器大小變化，自動 resize
    resizeObserver = new ResizeObserver(() => resize())
    resizeObserver.observe(chartContainer.value)
  })

  onUnmounted(() => {
    resizeObserver?.disconnect()
    chart.value?.remove()
    chart.value = null
    isReady.value = false
  })

  return { chartContainer, chart, isReady, resize }
}
```

---

### Step 4｜composables/useECharts.ts

```typescript
// packages/charts/src/composables/useECharts.ts
import { ref, onMounted, onUnmounted, type Ref } from 'vue'
import * as echarts from 'echarts/core'
import {
  BarChart, LineChart, CandlestickChart, HeatmapChart,
} from 'echarts/charts'
import {
  GridComponent, TooltipComponent, LegendComponent,
  DataZoomComponent, MarkLineComponent, MarkPointComponent,
  VisualMapComponent,
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import type { ECOption } from '../types'

// 按需引入（縮小 bundle）
echarts.use([
  BarChart, LineChart, CandlestickChart, HeatmapChart,
  GridComponent, TooltipComponent, LegendComponent,
  DataZoomComponent, MarkLineComponent, MarkPointComponent,
  VisualMapComponent,
  CanvasRenderer,
])

interface UseEChartsReturn {
  chartContainer: Ref<HTMLElement | null>
  chartInstance: Ref<echarts.ECharts | null>
  setOption: (option: ECOption, notMerge?: boolean) => void
  resize: () => void
  isReady: Ref<boolean>
}

export function useECharts(): UseEChartsReturn {
  const chartContainer = ref<HTMLElement | null>(null)
  const chartInstance = ref<echarts.ECharts | null>(null)
  const isReady = ref(false)
  let resizeObserver: ResizeObserver | null = null

  function setOption(option: ECOption, notMerge = false): void {
    chartInstance.value?.setOption(option, notMerge)
  }

  function resize(): void {
    chartInstance.value?.resize()
  }

  onMounted(() => {
    if (!chartContainer.value) return

    chartInstance.value = echarts.init(chartContainer.value, null, {
      renderer: 'canvas',
      useDirtyRect: true, // 效能優化
    })
    isReady.value = true

    // 自動 resize
    resizeObserver = new ResizeObserver(() => resize())
    resizeObserver.observe(chartContainer.value)
  })

  onUnmounted(() => {
    resizeObserver?.disconnect()
    chartInstance.value?.dispose()
    chartInstance.value = null
    isReady.value = false
  })

  return { chartContainer, chartInstance, setOption, resize, isReady }
}
```

---

### Step 5｜types.ts（ECharts 型別）

```typescript
// packages/charts/src/types.ts
import type {
  BarSeriesOption, LineSeriesOption,
  CandlestickSeriesOption, HeatmapSeriesOption,
} from 'echarts/charts'
import type {
  GridComponentOption, TooltipComponentOption,
  LegendComponentOption, DataZoomComponentOption,
  VisualMapComponentOption,
} from 'echarts/components'
import type { ComposeOption } from 'echarts/core'

/** 組合 ECharts Option 型別 */
export type ECOption = ComposeOption<
  | BarSeriesOption
  | LineSeriesOption
  | CandlestickSeriesOption
  | HeatmapSeriesOption
  | GridComponentOption
  | TooltipComponentOption
  | LegendComponentOption
  | DataZoomComponentOption
  | VisualMapComponentOption
>
```

---

### Step 6｜index.ts

```typescript
// packages/charts/src/index.ts
// Composables
export { useTradingViewChart } from './composables/useTradingViewChart'
export { useECharts } from './composables/useECharts'

// Theme
export { STOCK_COLORS, BASE_ECHARTS_OPTION, INSTITUTIONAL_COLORS, MARGIN_COLORS } from './theme/echarts-theme'

// Types
export type { ECOption } from './types'
```

---

## 驗收檢查

| 項目 | 方式 | 預期結果 |
|------|------|---------|
| 套件 import | `import { useTradingViewChart } from '@taiwan-stock/charts'` | 無錯誤 |
| TV Chart 初始化 | 掛載含 `ref` 的 div | 圖表正確渲染 |
| ECharts 初始化 | 掛載含 `ref` 的 div | 圖表正確渲染 |
| 自動 resize | 改變容器寬度 | 圖表自動調整 |
| 元件銷毀 | unmount 元件 | chart dispose，無記憶體洩漏 |
| type-check | `pnpm type-check` | 無錯誤 |

---

## 注意事項
- ECharts 使用**按需引入**，只 use 實際用到的元件，bundle size 大幅縮小
- `useDirtyRect: true` 只重繪變化的區域，提升動畫效能
- 兩個 composable 都在 `onUnmounted` 清理資源，防止記憶體洩漏
- `TV_DEFAULT_OPTIONS` 使用 `transparent` 背景，讓圖表融入頁面背景色


---
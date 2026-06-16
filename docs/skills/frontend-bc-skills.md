# 台股盤後資料收集站 — 前端 B + C Agent Skill 文件

> 涵蓋 FB-01~FB-08（圖表+主站核心頁面）、FC-01~FC-09（功能頁面+Admin）

---


---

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

---
name: FB-02-kline-volume-charts
description: 建立 K 線圖（KLineChart）與成交量圖（VolumeChart）元件。KLineChart 使用 TradingView Lightweight Charts，支援日週月切換、MA5/10/20/60 均線疊加、dataZoom 聯動。VolumeChart 使用 ECharts，長條顏色隨漲跌。需在 FB-01 完成後執行。
---

# FB-02｜KLineChart + VolumeChart

## 角色
前端工程師 B — 圖表 + 主站核心頁面

## 輸入
- FB-01 完成（useTradingViewChart、useECharts、STOCK_COLORS）
- FA-02 完成（DailyQuote 型別）

## 輸出
- `KLineChart.vue`（TradingView K 線 + 均線）
- `VolumeChart.vue`（ECharts 成交量）

---

## 執行步驟

### Step 1｜KLineChart.vue

```vue
<!-- packages/charts/src/components/KLineChart.vue -->
<script setup lang="ts">
import { watch, computed, ref } from 'vue'
import {
  CandlestickSeries,
  LineSeries,
  type CandlestickData,
  type LineData,
  type Time,
} from 'lightweight-charts'
import type { DailyQuote } from '@taiwan-stock/types'
import { useTradingViewChart } from '../composables/useTradingViewChart'
import { STOCK_COLORS } from '../theme/echarts-theme'

type Interval = 'daily' | 'weekly' | 'monthly'
type MAKey = 5 | 10 | 20 | 60

interface Props {
  data: DailyQuote[]
  interval?: Interval
  height?: number
  showMA?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  interval: 'daily',
  height: 320,
  showMA: true,
})

const emit = defineEmits<{
  'interval-change': [interval: Interval]
  'zoom-change': [range: { from: number; to: number }]
}>()

const intervals: { value: Interval; label: string }[] = [
  { value: 'daily', label: '日' },
  { value: 'weekly', label: '週' },
  { value: 'monthly', label: '月' },
]

const { chartContainer, chart, isReady } = useTradingViewChart({
  height: props.height,
})

/** 計算移動平均線 */
function calcMA(data: DailyQuote[], period: MAKey): LineData<Time>[] {
  return data
    .map((d, i) => {
      if (i < period - 1) return null
      const slice = data.slice(i - period + 1, i + 1)
      const avg = slice.reduce((s, r) => s + r.close, 0) / period
      return { time: d.date as Time, value: parseFloat(avg.toFixed(2)) }
    })
    .filter((v): v is LineData<Time> => v !== null)
}

const MA_COLORS: Record<MAKey, string> = {
  5: '#F59E0B',
  10: '#3B82F6',
  20: '#8B5CF6',
  60: '#EC4899',
}

let candleSeries: ReturnType<typeof chart.value.addSeries> | null = null
let maSeriesMap: Map<MAKey, ReturnType<typeof chart.value.addSeries>> = new Map()

function initSeries(): void {
  if (!chart.value || !isReady.value) return

  // 清除舊 series
  for (const s of maSeriesMap.values()) chart.value.removeSeries(s)
  maSeriesMap.clear()
  if (candleSeries) { chart.value.removeSeries(candleSeries); candleSeries = null }

  // K 線 series
  candleSeries = chart.value.addSeries(CandlestickSeries, {
    upColor: STOCK_COLORS.up,
    downColor: STOCK_COLORS.down,
    borderUpColor: STOCK_COLORS.up,
    borderDownColor: STOCK_COLORS.down,
    wickUpColor: STOCK_COLORS.up,
    wickDownColor: STOCK_COLORS.down,
  })

  // MA series
  if (props.showMA) {
    for (const period of [5, 10, 20, 60] as MAKey[]) {
      const maSeries = chart.value.addSeries(LineSeries, {
        color: MA_COLORS[period],
        lineWidth: 1,
        crosshairMarkerVisible: false,
        priceLineVisible: false,
        lastValueVisible: false,
      })
      maSeriesMap.set(period, maSeries)
    }
  }
}

function updateData(): void {
  if (!candleSeries || !props.data.length) return

  const candles: CandlestickData<Time>[] = props.data.map(d => ({
    time: d.date as Time,
    open: d.open,
    high: d.high,
    low: d.low,
    close: d.close,
  }))
  candleSeries.setData(candles)

  if (props.showMA) {
    for (const [period, series] of maSeriesMap.entries()) {
      series.setData(calcMA(props.data, period))
    }
  }

  chart.value?.timeScale().fitContent()
}

watch(isReady, (ready) => {
  if (ready) { initSeries(); updateData() }
})

watch(() => props.data, () => updateData(), { deep: false })
</script>

<template>
  <div class="flex flex-col gap-2">
    <!-- 區間切換按鈕 -->
    <div class="flex items-center gap-1">
      <button
        v-for="iv in intervals"
        :key="iv.value"
        :class="[
          'rounded px-2.5 py-1 text-xs font-medium transition-colors',
          interval === iv.value
            ? 'bg-up text-white'
            : 'text-gray-500 hover:bg-gray-100',
        ]"
        @click="emit('interval-change', iv.value)"
      >
        {{ iv.label }}
      </button>

      <!-- MA 圖例 -->
      <div v-if="showMA" class="ml-3 flex items-center gap-3">
        <span
          v-for="[period, color] in Object.entries(MA_COLORS)"
          :key="period"
          class="flex items-center gap-1 text-xs text-gray-400"
        >
          <span class="inline-block h-0.5 w-5 rounded" :style="{ backgroundColor: color }" />
          MA{{ period }}
        </span>
      </div>
    </div>

    <!-- 圖表容器 -->
    <div
      ref="chartContainer"
      :style="{ height: `${height}px` }"
      class="w-full rounded-lg overflow-hidden"
    />
  </div>
</template>
```

---

### Step 2｜VolumeChart.vue

```vue
<!-- packages/charts/src/components/VolumeChart.vue -->
<script setup lang="ts">
import { watch } from 'vue'
import type { DailyQuote } from '@taiwan-stock/types'
import { useECharts } from '../composables/useECharts'
import { STOCK_COLORS, BASE_ECHARTS_OPTION } from '../theme/echarts-theme'
import type { ECOption } from '../types'

interface Props {
  data: DailyQuote[]
  height?: number
  /** 與 KLineChart 的 dataZoom 聯動 */
  zoomRange?: { from: number; to: number } | null
}

const props = withDefaults(defineProps<Props>(), {
  height: 100,
  zoomRange: null,
})

const { chartContainer, setOption, isReady } = useECharts()

function buildOption(): ECOption {
  if (!props.data.length) return {}

  const dates = props.data.map(d => d.date)
  const volumes = props.data.map(d => d.volume)
  const isUpList = props.data.map((d, i) => {
    if (i === 0) return true
    return d.close >= props.data[i - 1]!.close
  })

  return {
    ...BASE_ECHARTS_OPTION,
    grid: { top: 4, right: 8, bottom: 32, left: 60 },
    xAxis: {
      ...(BASE_ECHARTS_OPTION.xAxis as object),
      data: dates,
    },
    yAxis: {
      ...(BASE_ECHARTS_OPTION.yAxis as object),
      axisLabel: {
        color: STOCK_COLORS.textLight,
        fontSize: 10,
        formatter: (v: number) => {
          if (v >= 1e8) return `${(v / 1e8).toFixed(0)}億`
          if (v >= 1e4) return `${(v / 1e4).toFixed(0)}萬`
          return String(v)
        },
      },
    },
    series: [
      {
        type: 'bar',
        data: volumes.map((v, i) => ({
          value: v,
          itemStyle: {
            color: isUpList[i] ? STOCK_COLORS.upSoft : STOCK_COLORS.downSoft,
            borderColor: isUpList[i] ? STOCK_COLORS.up : STOCK_COLORS.down,
            borderWidth: 1,
          },
        })),
        barMaxWidth: 10,
      },
    ],
    dataZoom: [
      {
        type: 'inside',
        start: 60,
        end: 100,
        minValueSpan: 10,
      },
    ],
    tooltip: {
      ...(BASE_ECHARTS_OPTION.tooltip as object),
      formatter: (params: unknown) => {
        const p = (params as { dataIndex: number }[])[0]
        if (!p) return ''
        const d = props.data[p.dataIndex]
        if (!d) return ''
        const vol = d.volume >= 1e4
          ? `${(d.volume / 1e4).toFixed(1)} 萬張`
          : `${d.volume} 張`
        return `<div style="font-size:12px">
          <div style="color:#aaa">${d.date}</div>
          <div>成交量 <b>${vol}</b></div>
        </div>`
      },
    },
  }
}

watch(isReady, (ready) => { if (ready) setOption(buildOption(), true) })
watch(() => props.data, () => { if (isReady.value) setOption(buildOption(), true) })
</script>

<template>
  <div
    ref="chartContainer"
    :style="{ height: `${height}px` }"
    class="w-full"
  />
</template>
```

---

### Step 3｜更新 index.ts

```typescript
// packages/charts/src/index.ts（新增元件 export）
export { useTradingViewChart } from './composables/useTradingViewChart'
export { useECharts } from './composables/useECharts'
export { STOCK_COLORS, BASE_ECHARTS_OPTION, INSTITUTIONAL_COLORS, MARGIN_COLORS } from './theme/echarts-theme'
export type { ECOption } from './types'

// 元件
export { default as KLineChart } from './components/KLineChart.vue'
export { default as VolumeChart } from './components/VolumeChart.vue'
```

---

## 驗收檢查

| 元件 | 測試案例 | 預期結果 |
|------|---------|---------|
| KLineChart | 傳入 60 筆 DailyQuote | 蠟燭圖正確渲染 |
| KLineChart | showMA=true | 4 條均線（MA5/10/20/60）正確顯示 |
| KLineChart | 點擊日/週/月按鈕 | emit interval-change |
| KLineChart | 上漲蠟燭 | 紅色（#E84747）|
| KLineChart | 下跌蠟燭 | 綠色（#1FA99E）|
| VolumeChart | 傳入同組資料 | 長條圖渲染，顏色隨漲跌 |
| VolumeChart | 視窗 resize | 圖表自動調整 |

---

## 注意事項
- `KLineChart` 的 `initSeries()` 在每次 interval 切換時需重建（TradingView 無法動態切換 series 型別）
- `calcMA` 當 `i < period - 1` 時回傳 `null`，過濾掉資料不足以計算均線的頭部
- `VolumeChart` 的漲跌判斷：今日 close ≥ 昨日 close → 紅色，否則綠色
- 第一根量棒因無昨日資料，預設顯示為紅色


---

---
name: FB-03-institutional-margin-charts
description: 建立三大法人圖（InstitutionalChart）與融資融券圖（MarginChart）元件。InstitutionalChart 顯示正負長條圖（淨買超/賣超）與累計折線。MarginChart 顯示融資/融券雙折線加增減柱狀圖。兩者皆使用 ECharts。需在 FB-01 完成後執行。
---

# FB-03｜InstitutionalChart + MarginChart

## 角色
前端工程師 B — 圖表 + 主站核心頁面

## 輸入
- FB-01 完成（useECharts、STOCK_COLORS、BASE_ECHARTS_OPTION）
- FA-02 完成（Institutional、Margin 型別）

## 輸出
- `InstitutionalChart.vue`（ECharts 法人正負長條 + 累計折線）
- `MarginChart.vue`（ECharts 融資融券雙折線 + 增減柱狀）

---

## 執行步驟

### Step 1｜InstitutionalChart.vue

```vue
<!-- packages/charts/src/components/InstitutionalChart.vue -->
<script setup lang="ts">
import { watch, computed } from 'vue'
import type { Institutional } from '@taiwan-stock/types'
import { useECharts } from '../composables/useECharts'
import { STOCK_COLORS, BASE_ECHARTS_OPTION, INSTITUTIONAL_COLORS } from '../theme/echarts-theme'
import type { ECOption } from '../types'

type InstType = 'foreign' | 'trust' | 'dealer' | 'total'

interface Props {
  data: Institutional[]
  type?: InstType
  height?: number
  showCumulative?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  type: 'foreign',
  height: 240,
  showCumulative: true,
})

const typeLabels: Record<InstType, string> = {
  foreign: '外資',
  trust: '投信',
  dealer: '自營商',
  total: '三大合計',
}

const { chartContainer, setOption, isReady } = useECharts()

const netValues = computed(() => {
  return props.data.map(d => {
    const val = {
      foreign: d.foreignNet,
      trust: d.trustNet,
      dealer: d.dealerNet,
      total: d.totalNet,
    }[props.type]
    return val ?? 0
  })
})

const cumulativeValues = computed(() => {
  let sum = 0
  return netValues.value.map(v => {
    sum += v
    return parseFloat((sum / 1e8).toFixed(2))
  })
})

function fmt(v: number): string {
  const abs = Math.abs(v)
  const sign = v >= 0 ? '+' : '-'
  if (abs >= 1e8) return `${sign}${(abs / 1e8).toFixed(1)}億`
  if (abs >= 1e4) return `${sign}${(abs / 1e4).toFixed(0)}萬`
  return `${v >= 0 ? '+' : ''}${v.toLocaleString()}`
}

function buildOption(): ECOption {
  if (!props.data.length) return {}

  const dates = props.data.map(d => d.date)
  const nets = netValues.value
  const cumulative = cumulativeValues.value

  return {
    ...BASE_ECHARTS_OPTION,
    legend: {
      show: props.showCumulative,
      top: 0,
      right: 0,
      textStyle: { color: STOCK_COLORS.text, fontSize: 11 },
    },
    grid: { top: props.showCumulative ? 32 : 8, right: 16, bottom: 36, left: 72 },
    xAxis: {
      ...(BASE_ECHARTS_OPTION.xAxis as object),
      data: dates,
      axisLabel: {
        color: STOCK_COLORS.textLight,
        fontSize: 10,
        rotate: dates.length > 15 ? 30 : 0,
      },
    },
    yAxis: [
      {
        ...(BASE_ECHARTS_OPTION.yAxis as object),
        name: '元',
        nameTextStyle: { color: STOCK_COLORS.textLight, fontSize: 10 },
        axisLabel: {
          color: STOCK_COLORS.textLight,
          fontSize: 10,
          formatter: (v: number) => {
            if (Math.abs(v) >= 1e8) return `${(v / 1e8).toFixed(0)}億`
            if (Math.abs(v) >= 1e4) return `${(v / 1e4).toFixed(0)}萬`
            return String(v)
          },
        },
      },
      // 右軸：累計（億）
      {
        type: 'value',
        name: '累計(億)',
        nameTextStyle: { color: STOCK_COLORS.blue, fontSize: 10 },
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: STOCK_COLORS.blue,
          fontSize: 10,
          formatter: (v: number) => `${v.toFixed(0)}億`,
        },
        splitLine: { show: false },
      },
    ],
    series: [
      // 淨買超長條
      {
        name: typeLabels[props.type],
        type: 'bar',
        yAxisIndex: 0,
        data: nets.map(v => ({
          value: v,
          itemStyle: {
            color: v >= 0 ? INSTITUTIONAL_COLORS.buy : INSTITUTIONAL_COLORS.sell,
            opacity: 0.85,
          },
        })),
        barMaxWidth: 12,
        emphasis: { itemStyle: { opacity: 1 } },
      },
      // 累計折線
      ...(props.showCumulative
        ? [{
            name: '累計買超',
            type: 'line' as const,
            yAxisIndex: 1,
            data: cumulative,
            smooth: true,
            lineStyle: { color: INSTITUTIONAL_COLORS.cumulative, width: 1.5 },
            itemStyle: { color: INSTITUTIONAL_COLORS.cumulative },
            symbol: 'none',
          }]
        : []),
    ],
    tooltip: {
      ...(BASE_ECHARTS_OPTION.tooltip as object),
      formatter: (params: unknown) => {
        const ps = params as { dataIndex: number; seriesName: string; value: number }[]
        if (!ps.length) return ''
        const d = props.data[ps[0]!.dataIndex]
        if (!d) return ''
        return `<div style="font-size:12px">
          <div style="color:#aaa;margin-bottom:4px">${d.date}</div>
          ${ps.map(p => `<div>${p.seriesName}：<b>${fmt(p.value)}</b></div>`).join('')}
        </div>`
      },
    },
  }
}

watch(isReady, ready => { if (ready) setOption(buildOption(), true) })
watch([() => props.data, () => props.type], () => {
  if (isReady.value) setOption(buildOption(), true)
})
</script>

<template>
  <div class="flex flex-col gap-1">
    <!-- 法人類型切換 -->
    <div class="flex items-center gap-1">
      <button
        v-for="(label, key) in typeLabels"
        :key="key"
        :class="[
          'rounded px-2.5 py-1 text-xs font-medium transition-colors',
          type === key ? 'bg-up text-white' : 'text-gray-500 hover:bg-gray-100',
        ]"
        @click="$emit('update:type', key)"
      >
        {{ label }}
      </button>
    </div>

    <div ref="chartContainer" :style="{ height: `${height}px` }" class="w-full" />
  </div>
</template>
```

---

### Step 2｜MarginChart.vue

```vue
<!-- packages/charts/src/components/MarginChart.vue -->
<script setup lang="ts">
import { watch } from 'vue'
import type { Margin } from '@taiwan-stock/types'
import { useECharts } from '../composables/useECharts'
import { STOCK_COLORS, BASE_ECHARTS_OPTION, MARGIN_COLORS } from '../theme/echarts-theme'
import type { ECOption } from '../types'

interface Props {
  data: Margin[]
  height?: number
}

const props = withDefaults(defineProps<Props>(), { height: 240 })

const { chartContainer, setOption, isReady } = useECharts()

function fmt(v: number): string {
  if (Math.abs(v) >= 1e4) return `${(v / 1e4).toFixed(1)} 萬`
  return `${v.toLocaleString()}`
}

function buildOption(): ECOption {
  if (!props.data.length) return {}

  const dates = props.data.map(d => d.date)
  const marginBalance = props.data.map(d => d.marginBalance)
  const shortBalance = props.data.map(d => d.shortBalance)
  const marginChange = props.data.map(d => d.marginChange)
  const shortChange = props.data.map(d => d.shortChange)

  return {
    ...BASE_ECHARTS_OPTION,
    legend: {
      show: true,
      top: 0,
      right: 0,
      data: ['融資餘額', '融券餘額', '融資增減', '融券增減'],
      textStyle: { color: STOCK_COLORS.text, fontSize: 11 },
    },
    grid: { top: 32, right: 60, bottom: 36, left: 72 },
    xAxis: {
      ...(BASE_ECHARTS_OPTION.xAxis as object),
      data: dates,
      axisLabel: {
        color: STOCK_COLORS.textLight,
        fontSize: 10,
        rotate: dates.length > 15 ? 30 : 0,
      },
    },
    yAxis: [
      // 左軸：餘額（張）
      {
        ...(BASE_ECHARTS_OPTION.yAxis as object),
        name: '張',
        axisLabel: {
          color: STOCK_COLORS.textLight,
          fontSize: 10,
          formatter: (v: number) => {
            if (v >= 1e4) return `${(v / 1e4).toFixed(0)}萬`
            return String(v)
          },
        },
      },
      // 右軸：增減（張）
      {
        type: 'value',
        name: '增減(張)',
        nameTextStyle: { color: STOCK_COLORS.textLight, fontSize: 10 },
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: STOCK_COLORS.textLight, fontSize: 10 },
        splitLine: { show: false },
      },
    ],
    series: [
      // 融資餘額折線（左軸）
      {
        name: '融資餘額',
        type: 'line',
        yAxisIndex: 0,
        data: marginBalance,
        smooth: true,
        lineStyle: { color: MARGIN_COLORS.margin, width: 2 },
        itemStyle: { color: MARGIN_COLORS.margin },
        symbol: 'none',
        areaStyle: { color: MARGIN_COLORS.increase, origin: 'auto' },
      },
      // 融券餘額折線（右軸，視覺上也在左）
      {
        name: '融券餘額',
        type: 'line',
        yAxisIndex: 0,
        data: shortBalance,
        smooth: true,
        lineStyle: { color: MARGIN_COLORS.short, width: 2 },
        itemStyle: { color: MARGIN_COLORS.short },
        symbol: 'none',
      },
      // 融資增減柱狀（右軸）
      {
        name: '融資增減',
        type: 'bar',
        yAxisIndex: 1,
        data: marginChange.map(v => ({
          value: v,
          itemStyle: {
            color: v >= 0 ? STOCK_COLORS.upMid : STOCK_COLORS.downMid,
          },
        })),
        barMaxWidth: 8,
        stack: 'change',
      },
      // 融券增減柱狀（右軸）
      {
        name: '融券增減',
        type: 'bar',
        yAxisIndex: 1,
        data: shortChange.map(v => ({
          value: v,
          itemStyle: {
            color: v >= 0 ? STOCK_COLORS.downMid : STOCK_COLORS.upMid,
          },
        })),
        barMaxWidth: 8,
        stack: 'change',
      },
    ],
    tooltip: {
      ...(BASE_ECHARTS_OPTION.tooltip as object),
      formatter: (params: unknown) => {
        const ps = params as { dataIndex: number; seriesName: string; value: number }[]
        if (!ps.length) return ''
        const d = props.data[ps[0]!.dataIndex]
        if (!d) return ''
        return `<div style="font-size:12px">
          <div style="color:#aaa;margin-bottom:4px">${d.date}</div>
          <div>融資餘額：<b>${fmt(d.marginBalance)} 張</b></div>
          <div>融資增減：<b style="color:${d.marginChange >= 0 ? STOCK_COLORS.up : STOCK_COLORS.down}">${d.marginChange >= 0 ? '+' : ''}${fmt(d.marginChange)}</b></div>
          <div>融券餘額：<b>${fmt(d.shortBalance)} 張</b></div>
          <div>融券增減：<b style="color:${d.shortChange >= 0 ? STOCK_COLORS.up : STOCK_COLORS.down}">${d.shortChange >= 0 ? '+' : ''}${fmt(d.shortChange)}</b></div>
          ${d.ratio != null ? `<div>券資比：<b>${d.ratio.toFixed(1)}%</b></div>` : ''}
        </div>`
      },
    },
  }
}

watch(isReady, ready => { if (ready) setOption(buildOption(), true) })
watch(() => props.data, () => { if (isReady.value) setOption(buildOption(), true) })
</script>

<template>
  <div ref="chartContainer" :style="{ height: `${height}px` }" class="w-full" />
</template>
```

---

### Step 3｜更新 index.ts

```typescript
// packages/charts/src/index.ts（新增）
export { default as InstitutionalChart } from './components/InstitutionalChart.vue'
export { default as MarginChart } from './components/MarginChart.vue'
```

---

## 驗收檢查

| 元件 | 測試案例 | 預期結果 |
|------|---------|---------|
| InstitutionalChart | 傳入 20 筆外資資料 | 正負長條圖正確渲染 |
| InstitutionalChart | 切換投信 tab | emit update:type，圖表更新 |
| InstitutionalChart | showCumulative=true | 右軸累計折線顯示 |
| InstitutionalChart | 買超長條 | 紅色（up）|
| InstitutionalChart | 賣超長條 | 綠色（down）|
| MarginChart | 傳入 20 筆資料 | 雙折線 + 增減柱狀渲染 |
| MarginChart | hover | tooltip 顯示餘額、增減、券資比 |

---

## 注意事項
- `InstitutionalChart` 的右軸累計單位為「億」，左軸原始值為「元」
- `MarginChart` 融資/融券餘額同在左軸（共用比例尺更直觀），增減在右軸
- 融券增減顏色邏輯：融券**增加**是利空（綠色），融券**減少**是利多（紅色）
- `barMaxWidth: 12/8` 限制長條寬度，避免資料少時長條過寬


---

---
name: FB-04-index-heatmap-charts
description: 建立大盤走勢折線圖（IndexLineChart）與類股熱力圖（HeatmapChart）元件。IndexLineChart 面積折線圖含 period 切換（1M/3M/6M/1Y）。HeatmapChart 方塊大小代表成交金額、顏色代表漲跌幅。兩者使用 ECharts。需在 FB-01 完成後執行。
---

# FB-04｜IndexLineChart + HeatmapChart

## 角色
前端工程師 B — 圖表 + 主站核心頁面

## 輸入
- FB-01 完成（useECharts、STOCK_COLORS、BASE_ECHARTS_OPTION）
- FA-02 完成（MarketHistoryItem、SectorHeatmapItem 型別）

## 輸出
- `IndexLineChart.vue`（ECharts 大盤走勢面積折線）
- `HeatmapChart.vue`（ECharts 類股熱力圖 Treemap）

---

## 執行步驟

### Step 1｜IndexLineChart.vue

```vue
<!-- packages/charts/src/components/IndexLineChart.vue -->
<script setup lang="ts">
import { watch } from 'vue'
import type { MarketHistoryItem } from '@taiwan-stock/types'
import { useECharts } from '../composables/useECharts'
import { STOCK_COLORS, BASE_ECHARTS_OPTION } from '../theme/echarts-theme'
import type { ECOption } from '../types'

type Period = '1M' | '3M' | '6M' | '1Y'

interface Props {
  data: MarketHistoryItem[]
  period?: Period
  height?: number
}

const props = withDefaults(defineProps<Props>(), {
  period: '3M',
  height: 260,
})

const emit = defineEmits<{ 'period-change': [period: Period] }>()

const periods: { value: Period; label: string }[] = [
  { value: '1M', label: '1個月' },
  { value: '3M', label: '3個月' },
  { value: '6M', label: '6個月' },
  { value: '1Y', label: '1年' },
]

const { chartContainer, setOption, isReady } = useECharts()

function buildOption(): ECOption {
  if (!props.data.length) return {}

  const dates = props.data.map(d => d.date)
  const closes = props.data.map(d => d.close)
  const first = closes[0] ?? 0
  const last = closes[closes.length - 1] ?? 0
  const isUp = last >= first
  const lineColor = isUp ? STOCK_COLORS.up : STOCK_COLORS.down
  const areaColor = isUp ? STOCK_COLORS.upSoft : STOCK_COLORS.downSoft

  const minVal = Math.min(...closes)
  const maxVal = Math.max(...closes)
  const minIdx = closes.indexOf(minVal)
  const maxIdx = closes.indexOf(maxVal)

  return {
    ...BASE_ECHARTS_OPTION,
    grid: { top: 20, right: 16, bottom: 40, left: 72 },
    xAxis: {
      ...(BASE_ECHARTS_OPTION.xAxis as object),
      data: dates,
      boundaryGap: false,
      axisLabel: {
        color: STOCK_COLORS.textLight,
        fontSize: 11,
        showMaxLabel: true,
        showMinLabel: true,
      },
    },
    yAxis: {
      ...(BASE_ECHARTS_OPTION.yAxis as object),
      min: (v: { min: number }) => Math.floor(v.min * 0.998),
      max: (v: { max: number }) => Math.ceil(v.max * 1.002),
      axisLabel: {
        color: STOCK_COLORS.textLight,
        fontSize: 11,
        formatter: (v: number) => v.toLocaleString(),
      },
    },
    series: [
      {
        type: 'line',
        data: closes,
        smooth: 0.3,
        symbol: 'none',
        lineStyle: { color: lineColor, width: 2 },
        itemStyle: { color: lineColor },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: lineColor.replace(')', ', 0.25)').replace('rgb', 'rgba') },
              { offset: 1, color: 'rgba(255,255,255,0)' },
            ],
          },
        },
        markPoint: {
          symbol: 'pin',
          symbolSize: 36,
          data: [
            {
              coord: [maxIdx, maxVal],
              itemStyle: { color: STOCK_COLORS.up },
              label: { formatter: () => maxVal.toFixed(0) },
            },
            {
              coord: [minIdx, minVal],
              itemStyle: { color: STOCK_COLORS.down },
              label: { formatter: () => minVal.toFixed(0) },
            },
          ],
        },
      },
    ],
    tooltip: {
      ...(BASE_ECHARTS_OPTION.tooltip as object),
      formatter: (params: unknown) => {
        const ps = params as { dataIndex: number; value: number }[]
        if (!ps.length) return ''
        const d = props.data[ps[0]!.dataIndex]
        if (!d) return ''
        const change = d.changePct != null
          ? `<span style="color:${d.changePct >= 0 ? STOCK_COLORS.up : STOCK_COLORS.down}">(${d.changePct >= 0 ? '+' : ''}${d.changePct?.toFixed(2)}%)</span>`
          : ''
        return `<div style="font-size:12px">
          <div style="color:#aaa;margin-bottom:4px">${d.date}</div>
          <div>收盤 <b>${d.close.toLocaleString()}</b> ${change}</div>
        </div>`
      },
    },
  }
}

watch(isReady, ready => { if (ready) setOption(buildOption(), true) })
watch(() => props.data, () => { if (isReady.value) setOption(buildOption(), true) })
</script>

<template>
  <div class="flex flex-col gap-2">
    <!-- Period 切換 -->
    <div class="flex items-center gap-1">
      <button
        v-for="p in periods"
        :key="p.value"
        :class="[
          'rounded px-2.5 py-1 text-xs font-medium transition-colors',
          period === p.value ? 'bg-gray-900 text-white' : 'text-gray-500 hover:bg-gray-100',
        ]"
        @click="emit('period-change', p.value)"
      >
        {{ p.label }}
      </button>
    </div>

    <div ref="chartContainer" :style="{ height: `${height}px` }" class="w-full" />
  </div>
</template>
```

---

### Step 2｜HeatmapChart.vue（Treemap 類股熱力圖）

```vue
<!-- packages/charts/src/components/HeatmapChart.vue -->
<script setup lang="ts">
import { watch } from 'vue'
import type { SectorHeatmapItem } from '@taiwan-stock/types'
import { useECharts } from '../composables/useECharts'
import { STOCK_COLORS } from '../theme/echarts-theme'
import type { ECOption } from '../types'

interface Props {
  data: SectorHeatmapItem[]
  height?: number
}

const props = withDefaults(defineProps<Props>(), { height: 240 })

const { chartContainer, setOption, isReady } = useECharts()

/** 根據漲跌幅計算顏色（深紅→淺紅→白→淺綠→深綠）*/
function changePctToColor(pct: number): string {
  if (pct >= 3) return '#D32F2F'
  if (pct >= 1.5) return STOCK_COLORS.up
  if (pct >= 0.5) return '#EF9A9A'
  if (pct > -0.5) return '#E0E0E0'
  if (pct > -1.5) return '#80CBC4'
  if (pct > -3) return STOCK_COLORS.down
  return '#00695C'
}

/** 根據漲跌幅決定文字顏色（確保對比度）*/
function textColor(pct: number): string {
  if (Math.abs(pct) >= 1.5) return '#FFFFFF'
  return STOCK_COLORS.text
}

function buildOption(): ECOption {
  if (!props.data.length) return {}

  const treeData = props.data.map(d => ({
    name: d.sectorName,
    value: d.value,         // 方塊大小 = 成交值
    changePct: d.changePct, // 顏色依據
  }))

  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'item',
      backgroundColor: '#1C2833',
      borderColor: 'transparent',
      textStyle: { color: '#fff', fontSize: 12 },
      formatter: (params: unknown) => {
        const p = params as { data: { name: string; changePct: number; value: number } }
        const { name, changePct, value } = p.data
        const sign = changePct >= 0 ? '+' : ''
        const val = value >= 1e8
          ? `${(value / 1e8).toFixed(1)}億`
          : `${(value / 1e4).toFixed(0)}萬`
        return `<div style="font-size:12px">
          <b>${name}</b><br/>
          漲跌幅：<span style="color:${changePct >= 0 ? STOCK_COLORS.up : STOCK_COLORS.down}">${sign}${changePct.toFixed(2)}%</span><br/>
          成交值：${val}
        </div>`
      },
    },
    series: [
      {
        type: 'treemap',
        roam: false,          // 禁止拖曳
        nodeClick: false,     // 禁止點擊展開
        breadcrumb: { show: false },
        width: '100%',
        height: '100%',
        data: treeData,
        label: {
          show: true,
          formatter: (params: unknown) => {
            const p = params as { data: { name: string; changePct: number } }
            const sign = p.data.changePct >= 0 ? '+' : ''
            return `{name|${p.data.name}}\n{pct|${sign}${p.data.changePct.toFixed(2)}%}`
          },
          rich: {
            name: {
              fontSize: 12,
              fontWeight: 600,
              lineHeight: 18,
            },
            pct: {
              fontSize: 11,
              lineHeight: 16,
            },
          },
        },
        itemStyle: {
          gapWidth: 2,
          borderWidth: 0,
        },
        levels: [
          {
            itemStyle: { gapWidth: 3 },
            upperLabel: { show: false },
          },
        ],
        visibleMin: 300,
        // 動態設定每個節點的顏色
        colorMappingBy: 'value',
        // 用自訂函式設定顏色（ECharts treemap 透過 data 的 itemStyle 設定）
        data: treeData.map(d => ({
          ...d,
          itemStyle: {
            color: changePctToColor(d.changePct),
          },
          label: {
            color: textColor(d.changePct),
          },
        })),
      },
    ],
  }
}

watch(isReady, ready => { if (ready) setOption(buildOption(), true) })
watch(() => props.data, () => { if (isReady.value) setOption(buildOption(), true) })
</script>

<template>
  <div ref="chartContainer" :style="{ height: `${height}px` }" class="w-full" />
</template>
```

---

### Step 3｜更新 index.ts

```typescript
// packages/charts/src/index.ts（新增）
export { default as IndexLineChart } from './components/IndexLineChart.vue'
export { default as HeatmapChart } from './components/HeatmapChart.vue'
```

---

## 驗收檢查

| 元件 | 測試案例 | 預期結果 |
|------|---------|---------|
| IndexLineChart | 傳入 60 筆歷史資料 | 面積折線圖渲染，標記最高/最低點 |
| IndexLineChart | 整體上漲（last > first）| 紅色線條 + 紅色漸層底 |
| IndexLineChart | 整體下跌 | 綠色線條 + 綠色漸層底 |
| IndexLineChart | 點擊 1Y 按鈕 | emit period-change('1Y') |
| HeatmapChart | 傳入類股資料 | Treemap 正確渲染 |
| HeatmapChart | 漲幅 3% | 深紅色方塊，白色文字 |
| HeatmapChart | 跌幅 3% | 深綠色方塊，白色文字 |
| HeatmapChart | 平盤 | 灰色方塊 |
| HeatmapChart | hover 方塊 | tooltip 顯示類股名稱、漲跌幅、成交值 |

---

## 完整圖表套件總覽（FB-01 ~ FB-04）

| 元件 | 圖表庫 | 說明 |
|------|-------|------|
| KLineChart | TradingView | K 線 + MA5/10/20/60 |
| VolumeChart | ECharts | 成交量長條（漲跌配色）|
| InstitutionalChart | ECharts | 法人正負長條 + 累計折線 |
| MarginChart | ECharts | 融資融券雙折線 + 增減柱狀 |
| IndexLineChart | ECharts | 大盤走勢面積折線 |
| HeatmapChart | ECharts | 類股 Treemap 熱力圖 |

---

## 注意事項
- `IndexLineChart` 的 `markPoint` 自動標記最高與最低點（依陣列 indexOf 找位置）
- `HeatmapChart` 使用 ECharts Treemap，方塊大小 = 成交值，不是漲跌幅
- Treemap 的 `roam: false` 禁止使用者拖曳縮放（簡化互動）
- 色階共 7 段：深紅/紅/淺紅/灰/淺綠/綠/深綠，閾值對應 ±0.5%/±1.5%/±3%


---

---
name: FB-05-apps-web-init
description: 初始化 apps/web 主站 Vue3 應用，設定 Vite、Vue Router（含 Navigation Guard）、Pinia（useAuthStore/useMarketStore/useStockStore/useWatchlistStore）、DefaultLayout、AuthLayout，整合 API Client interceptor。需在 FA-01~FA-04、FC-01 完成後執行。
---

# FB-05｜apps/web 初始化

## 角色
前端工程師 B — 圖表 + 主站核心頁面

## 輸入
- FA-01 完成（Monorepo 骨架）
- FA-04 完成（api-client）
- FC-01 完成（Pinia stores）

## 輸出
- `apps/web` 可啟動的 Vue3 主站骨架（port 3000）
- Vue Router（含 Navigation Guard）
- DefaultLayout、AuthLayout

---

## 目錄結構

```
apps/web/
├── package.json
├── tsconfig.json
├── vite.config.ts
├── index.html
└── src/
    ├── main.ts
    ├── app.vue
    ├── router/
    │   └── index.ts
    ├── stores/           # 由 FC-01 建立
    ├── layouts/
    │   ├── DefaultLayout.vue
    │   └── AuthLayout.vue
    ├── views/            # 各頁面（後續 Agent 建立）
    └── assets/
        └── main.css
```

---

## 執行步驟

### Step 1｜package.json

```json
// apps/web/package.json
{
  "name": "@taiwan-stock/web",
  "version": "0.0.0",
  "private": true,
  "scripts": {
    "dev": "vite",
    "build": "vue-tsc --noEmit && vite build",
    "preview": "vite preview",
    "lint": "eslint src --ext .vue,.ts",
    "type-check": "vue-tsc --noEmit"
  },
  "dependencies": {
    "vue": "^3.4.0",
    "vue-router": "^4.3.0",
    "pinia": "^2.1.0",
    "@taiwan-stock/types": "workspace:*",
    "@taiwan-stock/zod-schemas": "workspace:*",
    "@taiwan-stock/api-client": "workspace:*",
    "@taiwan-stock/ui": "workspace:*",
    "@taiwan-stock/charts": "workspace:*"
  },
  "devDependencies": {
    "@taiwan-stock/tsconfig": "workspace:*",
    "@taiwan-stock/eslint-config": "workspace:*",
    "@taiwan-stock/tailwind-config": "workspace:*",
    "@vitejs/plugin-vue": "^5.0.0",
    "autoprefixer": "^10.4.0",
    "tailwindcss": "^3.4.0",
    "typescript": "^5.4.0",
    "vite": "^5.2.0",
    "vue-tsc": "^2.0.0"
  }
}
```

---

### Step 2｜vite.config.ts

```typescript
// apps/web/vite.config.ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: { '@': resolve(__dirname, 'src') },
  },
  server: {
    port: 3000,
    proxy: {
      '/api/stock': {
        target: 'http://localhost:3002',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/stock/, '/api'),
      },
      '/api/auth': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/auth/, '/api'),
      },
    },
  },
})
```

---

### Step 3｜tsconfig.json

```json
// apps/web/tsconfig.json
{
  "extends": "@taiwan-stock/tsconfig/vue",
  "compilerOptions": {
    "baseUrl": ".",
    "paths": { "@/*": ["src/*"] }
  },
  "include": ["src/**/*", "env.d.ts"],
  "exclude": ["node_modules", "dist"]
}
```

---

### Step 4｜tailwind.config.ts

```typescript
// apps/web/tailwind.config.ts
import baseConfig from '@taiwan-stock/tailwind-config'
import type { Config } from 'tailwindcss'

export default {
  ...baseConfig,
  content: [
    './index.html',
    './src/**/*.{vue,ts}',
    '../../packages/ui/src/**/*.{vue,ts}',
    '../../packages/charts/src/**/*.{vue,ts}',
  ],
} satisfies Config
```

---

### Step 5｜src/main.ts

```typescript
// apps/web/src/main.ts
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { setupTokenStore, setupInterceptors, stockApiClient, authApiClient } from '@taiwan-stock/api-client'
import './assets/main.css'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(router)

// 初始化後才設定 interceptor（需要 Pinia 已就緒）
import { useAuthStore } from '@/stores/auth.store'

const authStore = useAuthStore()

setupTokenStore({
  getAccessToken: () => authStore.accessToken,
  getRefreshToken: () => authStore.refreshToken,
  setTokens: (access, refresh) => authStore.setTokens(access, refresh),
  clearTokens: () => authStore.clearTokens(),
  redirectToLogin: () => router.push('/login'),
})

setupInterceptors(stockApiClient)
setupInterceptors(authApiClient, true)

app.mount('#app')
```

---

### Step 6｜src/router/index.ts

```typescript
// apps/web/src/router/index.ts
import { createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('@/layouts/DefaultLayout.vue'),
    children: [
      { path: '', name: 'home', component: () => import('@/views/Home/index.vue') },
      { path: 'market', name: 'market', component: () => import('@/views/Home/index.vue') },
      { path: 'stocks/:id', name: 'stock-detail', component: () => import('@/views/Stock/index.vue') },
      { path: 'institutional', name: 'institutional', component: () => import('@/views/Institutional/index.vue') },
      { path: 'margin', name: 'margin', component: () => import('@/views/Margin/index.vue') },
      { path: 'screener', name: 'screener', component: () => import('@/views/Screener/index.vue') },
      {
        path: 'watchlist',
        name: 'watchlist',
        component: () => import('@/views/Watchlist/index.vue'),
        meta: { requiresAuth: true },
      },
    ],
  },
  {
    path: '/',
    component: () => import('@/layouts/AuthLayout.vue'),
    children: [
      { path: 'login', name: 'login', component: () => import('@/views/Auth/Login.vue') },
      { path: 'register', name: 'register', component: () => import('@/views/Auth/Register.vue') },
      { path: 'auth/callback', name: 'auth-callback', component: () => import('@/views/Auth/Callback.vue') },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0, behavior: 'smooth' }),
})

// Navigation Guard
router.beforeEach((to, _from, next) => {
  // 動態 import pinia store（避免循環依賴）
  const { useAuthStore } = require('@/stores/auth.store')
  const authStore = useAuthStore()

  if (to.meta['requiresAuth'] && !authStore.isLoggedIn) {
    next({ name: 'login', query: { redirect: to.fullPath } })
  } else if ((to.name === 'login' || to.name === 'register') && authStore.isLoggedIn) {
    next({ name: 'home' })
  } else {
    next()
  }
})

// 更新 document.title
router.afterEach((to) => {
  const titleMap: Record<string, string> = {
    home: '大盤總覽',
    'stock-detail': '個股詳情',
    institutional: '法人動向',
    margin: '融資融券',
    screener: '選股篩選器',
    watchlist: '自選股',
    login: '登入',
    register: '註冊',
  }
  const title = to.name ? (titleMap[String(to.name)] ?? '') : ''
  document.title = title ? `${title} — 台股盤後資料站` : '台股盤後資料站'
})

export default router
```

---

### Step 7｜DefaultLayout.vue

```vue
<!-- apps/web/src/layouts/DefaultLayout.vue -->
<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/stores/auth.store'
import { stockApi } from '@taiwan-stock/api-client'
import type { StockSearchItem } from '@taiwan-stock/types'
import { UserAvatar } from '@taiwan-stock/ui'

const router = useRouter()
const authStore = useAuthStore()
const { isLoggedIn, user } = storeToRefs(authStore)

// 搜尋欄
const searchQuery = ref('')
const searchResults = ref<StockSearchItem[]>([])
const showDropdown = ref(false)
let debounceTimer: ReturnType<typeof setTimeout> | null = null

async function onSearch(q: string): Promise<void> {
  searchQuery.value = q
  if (debounceTimer) clearTimeout(debounceTimer)
  if (!q.trim()) { searchResults.value = []; showDropdown.value = false; return }
  debounceTimer = setTimeout(async () => {
    searchResults.value = await stockApi.searchStocks(q)
    showDropdown.value = searchResults.value.length > 0
  }, 300)
}

function goToStock(id: string): void {
  showDropdown.value = false
  searchQuery.value = ''
  router.push({ name: 'stock-detail', params: { id } })
}

// 導覽項目
const navItems = [
  { name: 'home', label: '大盤', icon: '📊' },
  { name: 'institutional', label: '法人', icon: '🏦' },
  { name: 'margin', label: '融資券', icon: '💰' },
  { name: 'screener', label: '選股', icon: '🔍' },
  { name: 'watchlist', label: '自選股', icon: '⭐' },
]
</script>

<template>
  <div class="flex min-h-screen bg-gray-50">
    <!-- Sidebar -->
    <aside class="fixed inset-y-0 left-0 z-30 w-16 flex flex-col items-center border-r border-gray-100 bg-white py-4 gap-2 md:w-20">
      <!-- Logo -->
      <router-link to="/" class="mb-4 text-center">
        <span class="block text-lg font-bold text-up">台</span>
        <span class="block text-lg font-bold text-gray-800">股</span>
      </router-link>

      <!-- Nav -->
      <nav class="flex flex-col gap-1 w-full px-2">
        <router-link
          v-for="item in navItems"
          :key="item.name"
          :to="{ name: item.name }"
          class="flex flex-col items-center gap-0.5 rounded-lg px-1 py-2 text-center text-xs transition-colors"
          :class="$route.name === item.name
            ? 'bg-up-soft text-up font-semibold'
            : 'text-gray-500 hover:bg-gray-100'"
        >
          <span class="text-xl">{{ item.icon }}</span>
          <span class="hidden md:block">{{ item.label }}</span>
        </router-link>
      </nav>

      <!-- 使用者頭像 -->
      <div class="mt-auto">
        <router-link v-if="isLoggedIn && user" to="/watchlist">
          <UserAvatar :avatar-url="user.avatarUrl" :nickname="user.nickname" size="sm" />
        </router-link>
        <router-link v-else to="/login" class="text-xs text-gray-400 hover:text-up">
          登入
        </router-link>
      </div>
    </aside>

    <!-- Main -->
    <div class="flex flex-1 flex-col pl-16 md:pl-20">
      <!-- Top bar -->
      <header class="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-gray-100 bg-white/90 px-4 backdrop-blur">
        <!-- 搜尋欄 -->
        <div class="relative flex-1 max-w-sm">
          <input
            :value="searchQuery"
            placeholder="搜尋股票代號或名稱…"
            class="w-full h-9 rounded-lg border border-gray-200 bg-gray-50 px-3 text-sm outline-none focus:border-up focus:ring-2 focus:ring-up/20"
            @input="onSearch(($event.target as HTMLInputElement).value)"
            @blur="setTimeout(() => showDropdown = false, 150)"
            @focus="showDropdown = searchResults.length > 0"
          >
          <!-- 搜尋下拉 -->
          <div
            v-if="showDropdown"
            class="absolute top-full left-0 right-0 mt-1 rounded-xl border border-gray-100 bg-white shadow-lg z-50"
          >
            <button
              v-for="s in searchResults"
              :key="s.id"
              class="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-gray-50"
              @click="goToStock(s.id)"
            >
              <span class="font-mono text-sm font-semibold text-gray-700">{{ s.id }}</span>
              <span class="text-sm text-gray-600">{{ s.name }}</span>
              <span class="ml-auto text-xs text-gray-400">{{ s.market }}</span>
            </button>
          </div>
        </div>
      </header>

      <!-- Page content -->
      <main class="flex-1 p-4 md:p-6">
        <RouterView />
      </main>
    </div>
  </div>
</template>
```

---

### Step 8｜AuthLayout.vue

```vue
<!-- apps/web/src/layouts/AuthLayout.vue -->
<template>
  <div class="flex min-h-screen items-center justify-center bg-gray-50 p-4">
    <div class="w-full max-w-sm">
      <!-- Logo -->
      <div class="mb-8 text-center">
        <h1 class="text-2xl font-bold text-gray-900">
          台<span class="text-up">股</span>盤後資料站
        </h1>
        <p class="mt-1 text-sm text-gray-400">每日盤後自動更新</p>
      </div>
      <RouterView />
    </div>
  </div>
</template>
```

---

## 驗收檢查

| 項目 | 方式 | 預期結果 |
|------|------|---------|
| 服務啟動 | `pnpm dev` | `http://localhost:3000` 正常顯示 |
| 路由導覽 | 點擊側邊欄各項目 | 正確導向對應頁面 |
| 搜尋欄 | 輸入「台積」 | 300ms 後顯示搜尋結果下拉 |
| Navigation Guard | 未登入訪問 /watchlist | 導向 /login |
| 已登入訪問 /login | 已登入狀態 | 導向首頁 |
| document.title | 進入個股頁 | title 更新為「個股詳情 — 台股盤後資料站」|
| AuthLayout | 訪問 /login | 置中卡片式 layout |

---

## 注意事項
- Router Navigation Guard 使用 `require()` 動態引入 store，避免 Pinia 未初始化的問題
- 搜尋欄使用 `@blur` + `setTimeout(150ms)` 避免點擊下拉項目前 dropdown 消失
- Vite proxy 讓開發時前端可直接呼叫後端 API，不需設定 CORS
- `pl-16 md:pl-20` 為 sidebar 寬度的補償 padding


---

---
name: FB-06-home-page
description: 建立首頁大盤總覽頁面（views/Home/index.vue），包含大盤指數卡片、漲跌家數統計、IndexLineChart（1M/3M/6M/1Y 切換）、HeatmapChart 類股熱力圖、右側 NewsFeed 側欄。需在 FB-04、FB-05、FC-01 完成後執行。
---

# FB-06｜首頁（大盤總覽）

## 角色
前端工程師 B — 圖表 + 主站核心頁面

## 輸入
- FB-04 完成（IndexLineChart、HeatmapChart）
- FB-05 完成（apps/web 骨架）
- FC-01 完成（useMarketStore）
- FA-07 完成（NewsFeed）

## 輸出
- `apps/web/src/views/Home/index.vue` 完整首頁

---

## 執行步驟

### Step 1｜views/Home/index.vue

```vue
<!-- apps/web/src/views/Home/index.vue -->
<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useMarketStore } from '@/stores/market.store'
import { IndexLineChart, HeatmapChart } from '@taiwan-stock/charts'
import { NewsFeed, LoadingSkeleton } from '@taiwan-stock/ui'

type Period = '1M' | '3M' | '6M' | '1Y'

const marketStore = useMarketStore()
const { overview, heatmapData, historyData, isLoading } = storeToRefs(marketStore)

const period = ref<Period>('3M')

onMounted(async () => {
  await Promise.all([
    marketStore.fetchOverview(),
    marketStore.fetchHeatmap(),
    marketStore.fetchHistory(period.value),
  ])
})

async function onPeriodChange(p: Period): Promise<void> {
  period.value = p
  await marketStore.fetchHistory(p)
}

// 漲跌家數視覺化（百分比）
const upDownStats = computed(() => {
  if (!overview.value) return null
  const o = overview.value
  const total = o.upCount + o.downCount + o.flatCount
  if (total === 0) return null
  return {
    upPct: (o.upCount / total) * 100,
    downPct: (o.downCount / total) * 100,
    flatPct: (o.flatCount / total) * 100,
    limitUpPct: total > 0 ? (o.limitUpCount / total) * 100 : 0,
  }
})

// 漲跌幅格式化
function fmtPct(v: number): string {
  const sign = v >= 0 ? '+' : ''
  return `${sign}${v.toFixed(2)}%`
}

// 成交值格式化
function fmtValue(v: number): string {
  if (v >= 1e12) return `${(v / 1e12).toFixed(2)} 兆`
  if (v >= 1e8) return `${(v / 1e8).toFixed(0)} 億`
  return `${v.toLocaleString()}`
}
</script>

<template>
  <div class="space-y-6">
    <!-- Page title -->
    <div class="flex items-center justify-between">
      <h1 class="text-xl font-bold text-gray-900">大盤總覽</h1>
      <span class="text-xs text-gray-400">每日 14:35 更新</span>
    </div>

    <!-- 指數統計卡片 -->
    <div v-if="isLoading && !overview">
      <LoadingSkeleton type="card" />
    </div>
    <div v-else-if="overview" class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <!-- 加權指數 -->
      <div class="col-span-2 rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:col-span-1">
        <div class="text-xs font-medium uppercase tracking-wide text-gray-400">加權指數</div>
        <div class="mt-1 font-mono text-2xl font-bold text-gray-900">
          {{ overview.taiexClose.toLocaleString() }}
        </div>
        <div
          class="mt-0.5 text-sm font-semibold"
          :class="overview.taiexChange >= 0 ? 'text-up' : 'text-down'"
        >
          {{ overview.taiexChange >= 0 ? '+' : '' }}{{ overview.taiexChange.toFixed(2) }}
          ({{ fmtPct(overview.taiexChangePct) }})
        </div>
      </div>

      <!-- 成交值 -->
      <div class="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
        <div class="text-xs font-medium uppercase tracking-wide text-gray-400">成交值</div>
        <div class="mt-1 font-mono text-xl font-bold text-gray-900">
          {{ fmtValue(overview.totalValue) }}
        </div>
      </div>

      <!-- 上漲 -->
      <div class="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
        <div class="text-xs font-medium uppercase tracking-wide text-gray-400">上漲</div>
        <div class="mt-1 font-mono text-xl font-bold text-up">
          {{ overview.upCount.toLocaleString() }}
        </div>
        <div class="mt-0.5 text-xs text-gray-400">漲停 {{ overview.limitUpCount }}</div>
      </div>

      <!-- 下跌 -->
      <div class="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
        <div class="text-xs font-medium uppercase tracking-wide text-gray-400">下跌</div>
        <div class="mt-1 font-mono text-xl font-bold text-down">
          {{ overview.downCount.toLocaleString() }}
        </div>
        <div class="mt-0.5 text-xs text-gray-400">跌停 {{ overview.limitDownCount }}</div>
      </div>
    </div>

    <!-- 漲跌家數視覺化長條 -->
    <div v-if="upDownStats" class="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
      <div class="mb-2 flex items-center justify-between text-xs text-gray-500">
        <span class="font-semibold text-up">▲ {{ overview?.upCount }}</span>
        <span class="text-gray-400">平盤 {{ overview?.flatCount }}</span>
        <span class="font-semibold text-down">▼ {{ overview?.downCount }}</span>
      </div>
      <div class="flex h-3 w-full overflow-hidden rounded-full">
        <div :style="{ width: `${upDownStats.upPct}%` }" class="bg-up" />
        <div :style="{ width: `${upDownStats.flatPct}%` }" class="bg-gray-200" />
        <div :style="{ width: `${upDownStats.downPct}%` }" class="bg-down" />
      </div>
    </div>

    <!-- 主要內容：走勢圖 + 側欄新聞 -->
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <!-- 左側：走勢圖 + 熱力圖 -->
      <div class="space-y-6 lg:col-span-2">
        <!-- 大盤走勢折線圖 -->
        <div class="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
          <h2 class="mb-3 text-sm font-semibold text-gray-700">加權指數走勢</h2>
          <LoadingSkeleton v-if="isLoading && !historyData.length" type="chart" />
          <IndexLineChart
            v-else
            :data="historyData"
            :period="period"
            :height="240"
            @period-change="onPeriodChange"
          />
        </div>

        <!-- 類股熱力圖 -->
        <div class="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
          <h2 class="mb-3 text-sm font-semibold text-gray-700">類股漲跌熱力圖</h2>
          <LoadingSkeleton v-if="isLoading && !heatmapData.length" type="chart" />
          <HeatmapChart v-else :data="heatmapData" :height="220" />
        </div>
      </div>

      <!-- 右側：最新市場新聞 -->
      <div class="rounded-xl border border-gray-100 bg-white shadow-sm">
        <div class="border-b border-gray-100 px-4 py-3">
          <h2 class="text-sm font-semibold text-gray-700">市場最新消息</h2>
        </div>
        <div class="max-h-[520px] overflow-y-auto">
          <NewsFeed />
        </div>
      </div>
    </div>
  </div>
</template>
```

---

### Step 2｜useMarketStore（FC-01 建立，此處補充實作細節）

```typescript
// apps/web/src/stores/market.store.ts
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { stockApi } from '@taiwan-stock/api-client'
import type { MarketOverview, SectorHeatmapItem, MarketHistoryItem } from '@taiwan-stock/types'

type Period = '1M' | '3M' | '6M' | '1Y'

const PERIOD_LIMIT: Record<Period, number> = {
  '1M': 30,
  '3M': 90,
  '6M': 180,
  '1Y': 365,
}

export const useMarketStore = defineStore('market', () => {
  const overview = ref<MarketOverview | null>(null)
  const heatmapData = ref<SectorHeatmapItem[]>([])
  const historyData = ref<MarketHistoryItem[]>([])
  const isLoading = ref(false)

  async function fetchOverview(): Promise<void> {
    try {
      overview.value = await stockApi.getMarketOverview()
    } catch (e) {
      console.warn('[MarketStore] fetchOverview failed', e)
    }
  }

  async function fetchHeatmap(): Promise<void> {
    try {
      const res = await stockApi.getMarketHeatmap()
      heatmapData.value = res.sectors
    } catch (e) {
      console.warn('[MarketStore] fetchHeatmap failed', e)
    }
  }

  async function fetchHistory(period: Period): Promise<void> {
    isLoading.value = true
    try {
      historyData.value = await stockApi.getMarketHistory({
        interval: 'daily',
        limit: PERIOD_LIMIT[period],
      })
    } catch (e) {
      console.warn('[MarketStore] fetchHistory failed', e)
    } finally {
      isLoading.value = false
    }
  }

  return { overview, heatmapData, historyData, isLoading, fetchOverview, fetchHeatmap, fetchHistory }
})
```

---

## 驗收檢查

| 項目 | 測試方式 | 預期結果 |
|------|---------|---------|
| 頁面載入 | 訪問 `/` | 顯示大盤指數、成交值、漲跌家數 |
| Loading 狀態 | 網路延遲時 | 骨架屏正確顯示 |
| 漲跌長條 | 查看視覺化 | 紅/灰/綠比例正確 |
| 走勢圖 | 點擊 1Y 按鈕 | 圖表更新為 365 天資料 |
| 熱力圖 | 查看熱力圖 | 各類股方塊顏色正確 |
| 新聞側欄 | 捲動到底 | 自動載入更多新聞 |

---

## 注意事項
- `Promise.all` 並行載入三個 API，加快首頁載入速度
- 漲跌家數長條使用 flex 比例，自動適應各種數字
- 新聞側欄設定 `max-h-[520px] overflow-y-auto` 避免過長
- `LoadingSkeleton` 在資料尚未載入時顯示，資料到位後平滑切換


---

---
name: FB-07-stock-detail-page
description: 建立個股詳情頁（views/Stock/index.vue），包含股票頭部資訊、加入/移除自選股按鈕，以及 5 個 Tab（技術分析 K線+成交量、法人動向圖表+表格、融資融券圖表+表格、相關新聞、重大訊息）。需在 FB-02~FB-04、FC-01 完成後執行。
---

# FB-07｜個股詳情頁

## 角色
前端工程師 B — 圖表 + 主站核心頁面

## 輸入
- FB-02 完成（KLineChart、VolumeChart）
- FB-03 完成（InstitutionalChart、MarginChart）
- FB-05 完成（apps/web 骨架）
- FC-01 完成（useStockStore、useWatchlistStore）
- FA-07 完成（NewsFeed、MopsAnnouncementTag）

## 輸出
- `apps/web/src/views/Stock/index.vue` 完整個股詳情頁

---

## 執行步驟

### Step 1｜views/Stock/index.vue

```vue
<!-- apps/web/src/views/Stock/index.vue -->
<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useStockStore } from '@/stores/stock.store'
import { useWatchlistStore } from '@/stores/watchlist.store'
import { useAuthStore } from '@/stores/auth.store'
import { KLineChart, VolumeChart, InstitutionalChart, MarginChart } from '@taiwan-stock/charts'
import {
  StockPriceTag, DataTable, TrendBadge, LoadingSkeleton,
  NewsFeed, MopsAnnouncementTag, AppButton, EmptyState,
} from '@taiwan-stock/ui'
import type { Column } from '@taiwan-stock/types'

type Interval = 'daily' | 'weekly' | 'monthly'
type TabKey = 'technical' | 'institutional' | 'margin' | 'news' | 'mops'
type InstType = 'foreign' | 'trust' | 'dealer' | 'total'

const route = useRoute()
const stockId = computed(() => route.params['id'] as string)

const stockStore = useStockStore()
const watchlistStore = useWatchlistStore()
const authStore = useAuthStore()

const {
  currentStock, quoteData, institutionalData,
  marginData, isLoading,
} = storeToRefs(stockStore)

const { watchlist } = storeToRefs(watchlistStore)
const { isLoggedIn } = storeToRefs(authStore)

const activeTab = ref<TabKey>('technical')
const interval = ref<Interval>('daily')
const instType = ref<InstType>('foreign')

const isInWatchlist = computed(() =>
  watchlist.value.some(w => w.stockId === stockId.value)
)

onMounted(() => loadAll())
watch(stockId, () => loadAll())

async function loadAll(): Promise<void> {
  const id = stockId.value
  await Promise.all([
    stockStore.fetchStock(id),
    stockStore.fetchQuote(id, { interval: interval.value }),
    stockStore.fetchInstitutional(id),
    stockStore.fetchMargin(id),
  ])
  if (isLoggedIn.value) {
    await watchlistStore.fetchWatchlist()
  }
}

async function onIntervalChange(iv: Interval): Promise<void> {
  interval.value = iv
  await stockStore.fetchQuote(stockId.value, { interval: iv })
}

async function toggleWatchlist(): Promise<void> {
  if (!isLoggedIn.value) return
  if (isInWatchlist.value) {
    await watchlistStore.remove(stockId.value)
  } else {
    await watchlistStore.add(stockId.value)
  }
}

// ── DataTable 欄位設定 ──
const instColumns = [
  { key: 'date', label: '日期', align: 'left' },
  { key: 'foreignNet', label: '外資', align: 'right', sortable: true },
  { key: 'trustNet', label: '投信', align: 'right', sortable: true },
  { key: 'dealerNet', label: '自營', align: 'right', sortable: true },
  { key: 'totalNet', label: '合計', align: 'right', sortable: true },
]

const marginColumns = [
  { key: 'date', label: '日期', align: 'left' },
  { key: 'marginBalance', label: '融資餘額', align: 'right' },
  { key: 'marginChange', label: '融資增減', align: 'right', sortable: true },
  { key: 'shortBalance', label: '融券餘額', align: 'right' },
  { key: 'shortChange', label: '融券增減', align: 'right', sortable: true },
  { key: 'ratio', label: '券資比', align: 'right' },
]

function fmtNet(v: number): string {
  const abs = Math.abs(v)
  const sign = v >= 0 ? '+' : '-'
  if (abs >= 1e8) return `${sign}${(abs / 1e8).toFixed(1)}億`
  if (abs >= 1e4) return `${sign}${(abs / 1e4).toFixed(0)}萬`
  return `${v >= 0 ? '+' : ''}${v.toLocaleString()}`
}

const tabs: { key: TabKey; label: string }[] = [
  { key: 'technical', label: '技術分析' },
  { key: 'institutional', label: '法人動向' },
  { key: 'margin', label: '融資融券' },
  { key: 'news', label: '相關新聞' },
  { key: 'mops', label: '重大訊息' },
]
</script>

<template>
  <div class="space-y-4">
    <!-- 股票頭部 -->
    <div v-if="isLoading && !currentStock">
      <LoadingSkeleton type="card" />
    </div>
    <div v-else-if="currentStock" class="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
      <div class="flex items-start justify-between gap-4">
        <div>
          <div class="flex items-center gap-2">
            <h1 class="text-xl font-bold text-gray-900">{{ currentStock.name }}</h1>
            <span class="font-mono text-sm text-gray-400">{{ currentStock.id }}</span>
            <span class="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
              {{ currentStock.market }}
            </span>
          </div>
          <div class="mt-2" v-if="currentStock.latestQuote">
            <StockPriceTag
              :price="currentStock.latestQuote.close"
              :change-pct="currentStock.latestQuote.changePct"
              size="lg"
            />
          </div>
          <div class="mt-1.5 flex gap-3 text-xs text-gray-400" v-if="currentStock.latestQuote">
            <span>開 <span class="font-mono text-gray-700">{{ currentStock.latestQuote.open.toFixed(2) }}</span></span>
            <span>高 <span class="font-mono text-up">{{ currentStock.latestQuote.high.toFixed(2) }}</span></span>
            <span>低 <span class="font-mono text-down">{{ currentStock.latestQuote.low.toFixed(2) }}</span></span>
            <span>量 <span class="font-mono text-gray-700">{{ currentStock.latestQuote.volume.toLocaleString() }}張</span></span>
          </div>
        </div>

        <!-- 自選股按鈕 -->
        <AppButton
          v-if="isLoggedIn"
          :variant="isInWatchlist ? 'default' : 'outline'"
          size="sm"
          @click="toggleWatchlist"
        >
          {{ isInWatchlist ? '★ 已追蹤' : '☆ 加入自選' }}
        </AppButton>
      </div>
    </div>

    <!-- Tabs -->
    <div class="rounded-xl border border-gray-100 bg-white shadow-sm">
      <!-- Tab bar -->
      <div class="flex border-b border-gray-100">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          :class="[
            'px-4 py-3 text-sm font-medium transition-colors',
            activeTab === tab.key
              ? 'border-b-2 border-up text-up'
              : 'text-gray-500 hover:text-gray-700',
          ]"
          @click="activeTab = tab.key"
        >
          {{ tab.label }}
        </button>
      </div>

      <div class="p-4">
        <!-- Tab: 技術分析 -->
        <div v-if="activeTab === 'technical'" class="space-y-3">
          <LoadingSkeleton v-if="isLoading && !quoteData.length" type="chart" />
          <template v-else>
            <KLineChart
              :data="quoteData"
              :interval="interval"
              :height="300"
              @interval-change="onIntervalChange"
            />
            <VolumeChart :data="quoteData" :height="80" />
          </template>
        </div>

        <!-- Tab: 法人動向 -->
        <div v-else-if="activeTab === 'institutional'" class="space-y-4">
          <LoadingSkeleton v-if="isLoading && !institutionalData.length" type="chart" />
          <template v-else>
            <InstitutionalChart
              :data="institutionalData"
              :type="instType"
              :height="220"
              @update:type="instType = $event"
            />
            <DataTable
              :columns="instColumns"
              :data="institutionalData"
              row-key="date"
              empty-text="無法人資料"
            >
              <template #cell-foreignNet="{ value }">
                <span :class="(value as number) >= 0 ? 'text-up' : 'text-down'" class="font-mono text-xs">
                  {{ fmtNet(value as number) }}
                </span>
              </template>
              <template #cell-trustNet="{ value }">
                <span :class="(value as number) >= 0 ? 'text-up' : 'text-down'" class="font-mono text-xs">
                  {{ fmtNet(value as number) }}
                </span>
              </template>
              <template #cell-dealerNet="{ value }">
                <span :class="(value as number) >= 0 ? 'text-up' : 'text-down'" class="font-mono text-xs">
                  {{ fmtNet(value as number) }}
                </span>
              </template>
              <template #cell-totalNet="{ value }">
                <span :class="(value as number) >= 0 ? 'text-up font-semibold' : 'text-down font-semibold'" class="font-mono text-xs">
                  {{ fmtNet(value as number) }}
                </span>
              </template>
            </DataTable>
          </template>
        </div>

        <!-- Tab: 融資融券 -->
        <div v-else-if="activeTab === 'margin'" class="space-y-4">
          <LoadingSkeleton v-if="isLoading && !marginData.length" type="chart" />
          <template v-else>
            <MarginChart :data="marginData" :height="220" />
            <DataTable
              :columns="marginColumns"
              :data="marginData"
              row-key="date"
              empty-text="無融資融券資料"
            >
              <template #cell-marginChange="{ value }">
                <span :class="(value as number) >= 0 ? 'text-up' : 'text-down'" class="font-mono text-xs">
                  {{ (value as number) >= 0 ? '+' : '' }}{{ (value as number).toLocaleString() }}
                </span>
              </template>
              <template #cell-shortChange="{ value }">
                <span :class="(value as number) >= 0 ? 'text-down' : 'text-up'" class="font-mono text-xs">
                  {{ (value as number) >= 0 ? '+' : '' }}{{ (value as number).toLocaleString() }}
                </span>
              </template>
              <template #cell-ratio="{ value }">
                <span class="font-mono text-xs text-gray-700">
                  {{ value != null ? `${(value as number).toFixed(1)}%` : '—' }}
                </span>
              </template>
            </DataTable>
          </template>
        </div>

        <!-- Tab: 相關新聞 -->
        <div v-else-if="activeTab === 'news'">
          <NewsFeed :stock-id="stockId" />
        </div>

        <!-- Tab: 重大訊息 -->
        <div v-else-if="activeTab === 'mops'">
          <NewsFeed :stock-id="stockId" category="major_announcement" />
        </div>
      </div>
    </div>
  </div>
</template>
```

---

## 驗收檢查

| 項目 | 測試案例 | 預期結果 |
|------|---------|---------|
| 股票頭部 | 訪問 `/stocks/2330` | 顯示台積電名稱、收盤、開高低量 |
| 404 股票 | 訪問 `/stocks/9999` | API 回傳 404，顯示錯誤訊息 |
| K線 Tab | 技術分析 | K 線 + 成交量圖正確渲染 |
| 區間切換 | 點擊週/月 | 圖表更新 |
| 法人 Tab | 點擊法人動向 | 圖表 + DataTable 顯示 |
| 法人顏色 | 買超欄位 | 正數紅色，負數綠色 |
| 融資Tab | 點擊融資融券 | 雙折線 + 表格顯示 |
| 新聞 Tab | 點擊相關新聞 | 個股新聞列表，支援無限捲動 |
| 重大訊息 Tab | 點擊重大訊息 | 只顯示 major_announcement 類型 |
| 自選股按鈕 | 未登入時 | 不顯示按鈕 |
| 自選股按鈕 | 已登入，點擊加入 | 按鈕變為「★ 已追蹤」|

---

## 注意事項
- 融券增減顏色邏輯與融資相反：融券**增加**（利空）用綠色，**減少**（利多）用紅色
- `Promise.all` 並行載入股票資訊、K線、法人、融資券，加快首屏速度
- Tab 切換使用 `v-if` 而非 `v-show`，避免未選中 tab 的圖表佔用記憶體
- `NewsFeed` 的 `category="major_announcement"` 讓重大訊息 tab 只顯示 MOPS 公告


---

---
name: FB-08-institutional-page
description: 建立法人動向頁面（views/Institutional/index.vue），包含法人買賣超排行 DataTable（含 TrendBadge）、日期/市場/法人類型篩選列、連買連賣 N 日篩選區塊。點擊股票代號可導向個股頁。需在 FB-05、FA-06 完成後執行。
---

# FB-08｜法人動向頁

## 角色
前端工程師 B — 圖表 + 主站核心頁面

## 輸入
- FB-05 完成（apps/web 骨架）
- FA-06 完成（DataTable、TrendBadge、ChangePercent）
- FA-04 完成（stockApi.getInstitutionalRanking、getInstitutionalContinuous）

## 輸出
- `apps/web/src/views/Institutional/index.vue` 完整法人動向頁

---

## 執行步驟

### Step 1｜views/Institutional/index.vue

```vue
<!-- apps/web/src/views/Institutional/index.vue -->
<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { stockApi } from '@taiwan-stock/api-client'
import type { InstitutionalRankingItem, ContinuousItem, Market } from '@taiwan-stock/types'
import {
  DataTable, TrendBadge, AppSelect, AppButton, LoadingSkeleton, EmptyState,
} from '@taiwan-stock/ui'

type InstType = 'foreign' | 'trust' | 'dealer' | 'total'
type OrderType = 'buy' | 'sell'

// ── 排行榜 ──
const rankingData = ref<InstitutionalRankingItem[]>([])
const rankingLoading = ref(false)
const market = ref<Market>('ALL')
const instType = ref<InstType>('total')
const orderType = ref<OrderType>('buy')

// ── 連買連賣篩選 ──
const continuousData = ref<ContinuousItem[]>([])
const continuousLoading = ref(false)
const continuousDays = ref(3)
const continuousDirection = ref<'buy' | 'sell'>('buy')
const continuousType = ref<InstType>('total')

const router = useRouter()

// ── 選項 ──
const marketOptions = [
  { label: '全部', value: 'ALL' },
  { label: '上市 TWSE', value: 'TWSE' },
  { label: '上櫃 TPEX', value: 'TPEX' },
]
const instTypeOptions = [
  { label: '三大合計', value: 'total' },
  { label: '外資', value: 'foreign' },
  { label: '投信', value: 'trust' },
  { label: '自營商', value: 'dealer' },
]
const daysOptions = Array.from({ length: 9 }, (_, i) => ({
  label: `${i + 2} 日`,
  value: i + 2,
}))

// ── 排行榜欄位 ──
const rankingColumns = [
  { key: 'rank', label: '#', width: 'w-8' },
  { key: 'stockId', label: '代號', align: 'left' as const },
  { key: 'stockName', label: '名稱', align: 'left' as const },
  { key: 'buyAmount', label: '買超金額', align: 'right' as const, sortable: true },
  { key: 'sellAmount', label: '賣超金額', align: 'right' as const, sortable: true },
  { key: 'netAmount', label: '淨買超', align: 'right' as const, sortable: true },
]

const continuousColumns = [
  { key: 'stockId', label: '代號', align: 'left' as const },
  { key: 'stockName', label: '名稱', align: 'left' as const },
  { key: 'continuousDays', label: '天數', align: 'center' as const },
  { key: 'totalNet', label: '累計淨買超', align: 'right' as const, sortable: true },
  { key: 'latestClose', label: '收盤', align: 'right' as const },
]

function fmtAmt(v: number): string {
  const abs = Math.abs(v)
  if (abs >= 1e8) return `${(v / 1e8).toFixed(1)}億`
  if (abs >= 1e4) return `${(v / 1e4).toFixed(0)}萬`
  return v.toLocaleString()
}

// 排行榜資料加上排名
const rankedData = computed(() =>
  rankingData.value.map((item, i) => ({ ...item, rank: i + 1 }))
)

async function loadRanking(): Promise<void> {
  rankingLoading.value = true
  try {
    rankingData.value = await stockApi.getInstitutionalRanking({
      market: market.value,
      type: instType.value,
      order: orderType.value,
      limit: 30,
    })
  } catch (e) {
    console.warn('[Institutional] loadRanking failed', e)
  } finally {
    rankingLoading.value = false
  }
}

async function loadContinuous(): Promise<void> {
  continuousLoading.value = true
  try {
    continuousData.value = await stockApi.getInstitutionalContinuous({
      days: continuousDays.value,
      direction: continuousDirection.value,
      type: continuousType.value,
      market: market.value,
    })
  } catch (e) {
    console.warn('[Institutional] loadContinuous failed', e)
  } finally {
    continuousLoading.value = false
  }
}

onMounted(() => { loadRanking(); loadContinuous() })

// 篩選條件改變時自動重新載入
watch([market, instType, orderType], loadRanking)
watch([continuousDays, continuousDirection, continuousType, market], loadContinuous)

function goToStock(id: string): void {
  router.push({ name: 'stock-detail', params: { id } })
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-xl font-bold text-gray-900">法人動向</h1>
    </div>

    <!-- 篩選列 -->
    <div class="flex flex-wrap items-center gap-3 rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
      <AppSelect
        v-model="market"
        :options="marketOptions"
        label=""
        class="w-36"
      />
      <AppSelect
        v-model="instType"
        :options="instTypeOptions"
        label=""
        class="w-36"
      />
      <!-- 買超/賣超切換 -->
      <div class="flex rounded-lg border border-gray-200 overflow-hidden">
        <button
          :class="['px-4 py-2 text-sm font-medium', orderType === 'buy' ? 'bg-up text-white' : 'bg-white text-gray-500 hover:bg-gray-50']"
          @click="orderType = 'buy'"
        >買超排行</button>
        <button
          :class="['px-4 py-2 text-sm font-medium', orderType === 'sell' ? 'bg-down text-white' : 'bg-white text-gray-500 hover:bg-gray-50']"
          @click="orderType = 'sell'"
        >賣超排行</button>
      </div>
    </div>

    <!-- 買賣超排行表格 -->
    <div class="rounded-xl border border-gray-100 bg-white shadow-sm">
      <div class="border-b border-gray-100 px-4 py-3">
        <h2 class="text-sm font-semibold text-gray-700">
          {{ orderType === 'buy' ? '買超' : '賣超' }}排行（前 30）
        </h2>
      </div>
      <div class="p-2">
        <LoadingSkeleton v-if="rankingLoading" type="table" :rows="10" />
        <DataTable
          v-else
          :columns="rankingColumns"
          :data="rankedData"
          row-key="stockId"
          empty-text="目前無排行資料"
          :on-row-click="(row) => goToStock(row.stockId)"
        >
          <!-- 排名 -->
          <template #cell-rank="{ value }">
            <span
              :class="['font-mono text-xs font-semibold', (value as number) <= 3 ? 'text-up' : 'text-gray-400']"
            >{{ value }}</span>
          </template>
          <!-- 代號 -->
          <template #cell-stockId="{ value }">
            <span class="font-mono text-sm font-semibold text-blue-600 hover:underline cursor-pointer">
              {{ value }}
            </span>
          </template>
          <!-- 買超金額 -->
          <template #cell-buyAmount="{ value }">
            <span class="font-mono text-xs text-up">{{ fmtAmt(value as number) }}</span>
          </template>
          <!-- 賣超金額 -->
          <template #cell-sellAmount="{ value }">
            <span class="font-mono text-xs text-down">{{ fmtAmt(Math.abs(value as number)) }}</span>
          </template>
          <!-- 淨買超 -->
          <template #cell-netAmount="{ value }">
            <span
              :class="['font-mono text-xs font-semibold', (value as number) >= 0 ? 'text-up' : 'text-down']"
            >
              {{ (value as number) >= 0 ? '+' : '' }}{{ fmtAmt(value as number) }}
            </span>
          </template>
        </DataTable>
      </div>
    </div>

    <!-- 連買/連賣篩選 -->
    <div class="rounded-xl border border-gray-100 bg-white shadow-sm">
      <div class="border-b border-gray-100 px-4 py-3">
        <h2 class="text-sm font-semibold text-gray-700">連買／連賣篩選</h2>
      </div>
      <div class="p-4">
        <!-- 篩選條件 -->
        <div class="mb-4 flex flex-wrap items-center gap-3">
          <div class="flex rounded-lg border border-gray-200 overflow-hidden">
            <button
              :class="['px-4 py-2 text-sm font-medium', continuousDirection === 'buy' ? 'bg-up text-white' : 'bg-white text-gray-500']"
              @click="continuousDirection = 'buy'"
            >連買</button>
            <button
              :class="['px-4 py-2 text-sm font-medium', continuousDirection === 'sell' ? 'bg-down text-white' : 'bg-white text-gray-500']"
              @click="continuousDirection = 'sell'"
            >連賣</button>
          </div>
          <AppSelect v-model="continuousDays" :options="daysOptions" class="w-24" />
          <AppSelect v-model="continuousType" :options="instTypeOptions" class="w-32" />
          <span class="text-sm text-gray-500">
            共 <strong class="text-gray-900">{{ continuousData.length }}</strong> 支
          </span>
        </div>

        <LoadingSkeleton v-if="continuousLoading" type="table" :rows="5" />
        <EmptyState
          v-else-if="!continuousLoading && continuousData.length === 0"
          :title="`目前無連${continuousDirection === 'buy' ? '買' : '賣'} ${continuousDays} 日以上的股票`"
          icon="filter"
        />
        <DataTable
          v-else
          :columns="continuousColumns"
          :data="continuousData"
          row-key="stockId"
          :on-row-click="(row) => goToStock(row.stockId)"
        >
          <template #cell-stockId="{ value }">
            <span class="font-mono text-sm font-semibold text-blue-600 cursor-pointer hover:underline">{{ value }}</span>
          </template>
          <template #cell-continuousDays="{ value, row }">
            <TrendBadge
              :days="value as number"
              :direction="continuousDirection"
              size="sm"
            />
          </template>
          <template #cell-totalNet="{ value }">
            <span
              :class="['font-mono text-xs font-semibold', (value as number) >= 0 ? 'text-up' : 'text-down']"
            >
              {{ (value as number) >= 0 ? '+' : '' }}{{ fmtAmt(value as number) }}
            </span>
          </template>
          <template #cell-latestClose="{ value }">
            <span class="font-mono text-xs">{{ (value as number).toFixed(2) }}</span>
          </template>
        </DataTable>
      </div>
    </div>
  </div>
</template>
```

---

## 驗收檢查

| 項目 | 測試案例 | 預期結果 |
|------|---------|---------|
| 排行榜 | 頁面載入 | 顯示三大合計買超前 30 |
| 市場篩選 | 選擇「上市 TWSE」| 重新載入，只顯示 TWSE 股票 |
| 法人類型 | 切換「外資」| 重新載入外資排行 |
| 買超/賣超 | 點擊「賣超排行」| 切換為賣超排序 |
| 排名顏色 | 前 3 名 | 紅色排名數字 |
| 點擊股票 | 點擊某行 | 導向 `/stocks/:id` |
| 連買篩選 | 選 5 日連買 | 顯示連買 5 日以上的股票 |
| TrendBadge | 連買 3 日 | 顯示「▲ 連買 3 日」紅色 badge |
| 空狀態 | 無符合結果 | EmptyState 提示 |

---

## 注意事項
- `watch([market, instType, orderType], loadRanking)` 任一條件改變自動重新載入
- 排行榜點擊整行可導向個股頁（`on-row-click`），代號欄有藍色 hover 效果
- `fmtAmt` 自動換算億/萬，負數 sellAmount 傳入時需取絕對值顯示
- 連買連賣篩選結果「0 筆」時顯示 EmptyState，說明條件過嚴而非錯誤


---

---
name: FC-01-pinia-stores
description: 建立 apps/web 所有 Pinia stores，包含 useAuthStore（JWT token 持久化）、useMarketStore（大盤資料）、useStockStore（個股資料）、useWatchlistStore（自選股）。需在 FB-05 完成後執行，其他頁面 Agent 皆依賴此 skill。
---

# FC-01｜Pinia Stores

## 角色
前端工程師 C — 功能頁面 + Admin

## 輸入
- FB-05 完成（apps/web 骨架）
- FA-04 完成（api-client）
- FA-02 完成（共用型別）

## 輸出
- `src/stores/auth.store.ts`
- `src/stores/market.store.ts`
- `src/stores/stock.store.ts`
- `src/stores/watchlist.store.ts`

---

## 執行步驟

### Step 1｜auth.store.ts

```typescript
// apps/web/src/stores/auth.store.ts
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { authApi } from '@taiwan-stock/api-client'
import type { User, LoginForm, RegisterForm } from '@taiwan-stock/types'

const ACCESS_TOKEN_KEY = 'tw_stock_access'
const REFRESH_TOKEN_KEY = 'tw_stock_refresh'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const accessToken = ref<string | null>(localStorage.getItem(ACCESS_TOKEN_KEY))
  const refreshToken = ref<string | null>(localStorage.getItem(REFRESH_TOKEN_KEY))
  const isLoading = ref(false)

  const isLoggedIn = computed(() => !!accessToken.value && !!user.value)

  function setTokens(access: string, refresh: string): void {
    accessToken.value = access
    refreshToken.value = refresh
    localStorage.setItem(ACCESS_TOKEN_KEY, access)
    localStorage.setItem(REFRESH_TOKEN_KEY, refresh)
  }

  function clearTokens(): void {
    accessToken.value = null
    refreshToken.value = null
    user.value = null
    localStorage.removeItem(ACCESS_TOKEN_KEY)
    localStorage.removeItem(REFRESH_TOKEN_KEY)
  }

  async function login(form: LoginForm): Promise<void> {
    isLoading.value = true
    try {
      const res = await authApi.login(form.email, form.password)
      setTokens(res.access_token, res.refresh_token)
      user.value = res.user
    } finally {
      isLoading.value = false
    }
  }

  async function register(form: RegisterForm): Promise<void> {
    isLoading.value = true
    try {
      const res = await authApi.register(form.email, form.password, form.nickname)
      setTokens(res.access_token, res.refresh_token)
      user.value = res.user
    } finally {
      isLoading.value = false
    }
  }

  async function logout(): Promise<void> {
    if (refreshToken.value) {
      try {
        await authApi.logout(refreshToken.value)
      } catch { /* 靜默失敗 */ }
    }
    clearTokens()
  }

  async function fetchMe(): Promise<void> {
    if (!accessToken.value) return
    try {
      user.value = await authApi.getMe()
    } catch {
      clearTokens()
    }
  }

  /** App 啟動時，若有 token 則自動取得使用者資料 */
  async function initializeAuth(): Promise<void> {
    if (accessToken.value && !user.value) {
      await fetchMe()
    }
  }

  return {
    user, accessToken, refreshToken, isLoading, isLoggedIn,
    setTokens, clearTokens, login, register, logout, fetchMe, initializeAuth,
  }
})
```

---

### Step 2｜market.store.ts

```typescript
// apps/web/src/stores/market.store.ts
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { stockApi } from '@taiwan-stock/api-client'
import type { MarketOverview, SectorHeatmapItem, MarketHistoryItem } from '@taiwan-stock/types'

type Period = '1M' | '3M' | '6M' | '1Y'

const PERIOD_LIMIT: Record<Period, number> = {
  '1M': 30, '3M': 90, '6M': 180, '1Y': 365,
}

export const useMarketStore = defineStore('market', () => {
  const overview = ref<MarketOverview | null>(null)
  const heatmapData = ref<SectorHeatmapItem[]>([])
  const historyData = ref<MarketHistoryItem[]>([])
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  async function fetchOverview(): Promise<void> {
    try {
      overview.value = await stockApi.getMarketOverview()
    } catch (e) {
      error.value = '無法載入大盤資料'
      console.warn('[MarketStore] fetchOverview failed', e)
    }
  }

  async function fetchHeatmap(): Promise<void> {
    try {
      const res = await stockApi.getMarketHeatmap()
      heatmapData.value = res.sectors
    } catch (e) {
      console.warn('[MarketStore] fetchHeatmap failed', e)
    }
  }

  async function fetchHistory(period: Period): Promise<void> {
    isLoading.value = true
    error.value = null
    try {
      historyData.value = await stockApi.getMarketHistory({
        interval: 'daily',
        limit: PERIOD_LIMIT[period],
      })
    } catch (e) {
      error.value = '無法載入走勢資料'
      console.warn('[MarketStore] fetchHistory failed', e)
    } finally {
      isLoading.value = false
    }
  }

  return {
    overview, heatmapData, historyData, isLoading, error,
    fetchOverview, fetchHeatmap, fetchHistory,
  }
})
```

---

### Step 3｜stock.store.ts

```typescript
// apps/web/src/stores/stock.store.ts
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { stockApi } from '@taiwan-stock/api-client'
import type {
  StockLatestQuote, DailyQuote, Institutional,
  Margin, QuoteParams,
} from '@taiwan-stock/types'

export const useStockStore = defineStore('stock', () => {
  const currentStock = ref<StockLatestQuote | null>(null)
  const quoteData = ref<DailyQuote[]>([])
  const institutionalData = ref<Institutional[]>([])
  const marginData = ref<Margin[]>([])
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  function reset(): void {
    currentStock.value = null
    quoteData.value = []
    institutionalData.value = []
    marginData.value = []
    error.value = null
  }

  async function fetchStock(id: string): Promise<void> {
    isLoading.value = true
    error.value = null
    try {
      currentStock.value = await stockApi.getStockDetail(id)
    } catch (e: unknown) {
      const status = (e as { response?: { status?: number } })?.response?.status
      error.value = status === 404 ? `找不到股票代號 ${id}` : '載入股票資料失敗'
      console.warn('[StockStore] fetchStock failed', e)
    } finally {
      isLoading.value = false
    }
  }

  async function fetchQuote(id: string, params: QuoteParams = {}): Promise<void> {
    try {
      quoteData.value = await stockApi.getStockQuote(id, { limit: 60, ...params })
    } catch (e) {
      console.warn('[StockStore] fetchQuote failed', e)
    }
  }

  async function fetchInstitutional(id: string, days = 20): Promise<void> {
    try {
      institutionalData.value = await stockApi.getStockInstitutional(id, { days })
    } catch (e) {
      console.warn('[StockStore] fetchInstitutional failed', e)
    }
  }

  async function fetchMargin(id: string, days = 20): Promise<void> {
    try {
      marginData.value = await stockApi.getStockMargin(id, { days })
    } catch (e) {
      console.warn('[StockStore] fetchMargin failed', e)
    }
  }

  return {
    currentStock, quoteData, institutionalData, marginData, isLoading, error,
    reset, fetchStock, fetchQuote, fetchInstitutional, fetchMargin,
  }
})
```

---

### Step 4｜watchlist.store.ts

```typescript
// apps/web/src/stores/watchlist.store.ts
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { watchlistApi } from '@taiwan-stock/api-client'
import type { WatchlistItem } from '@taiwan-stock/types'

export const useWatchlistStore = defineStore('watchlist', () => {
  const watchlist = ref<WatchlistItem[]>([])
  const isLoading = ref(false)

  async function fetchWatchlist(): Promise<void> {
    isLoading.value = true
    try {
      watchlist.value = await watchlistApi.getWatchlist()
    } catch (e) {
      console.warn('[WatchlistStore] fetchWatchlist failed', e)
    } finally {
      isLoading.value = false
    }
  }

  async function add(stockId: string, note?: string): Promise<void> {
    try {
      const item = await watchlistApi.addToWatchlist({ stockId, note })
      watchlist.value.unshift(item)
    } catch (e) {
      console.warn('[WatchlistStore] add failed', e)
      throw e
    }
  }

  async function remove(stockId: string): Promise<void> {
    try {
      await watchlistApi.removeFromWatchlist(stockId)
      watchlist.value = watchlist.value.filter(w => w.stockId !== stockId)
    } catch (e) {
      console.warn('[WatchlistStore] remove failed', e)
      throw e
    }
  }

  async function updateNote(stockId: string, note: string | null): Promise<void> {
    try {
      const updated = await watchlistApi.updateWatchlistNote(stockId, note)
      const idx = watchlist.value.findIndex(w => w.stockId === stockId)
      if (idx !== -1) watchlist.value[idx] = updated
    } catch (e) {
      console.warn('[WatchlistStore] updateNote failed', e)
      throw e
    }
  }

  return { watchlist, isLoading, fetchWatchlist, add, remove, updateNote }
})
```

---

### Step 5｜在 App.vue 初始化 Auth

```vue
<!-- apps/web/src/App.vue -->
<script setup lang="ts">
import { onMounted } from 'vue'
import { useAuthStore } from '@/stores/auth.store'

const authStore = useAuthStore()

// App 啟動時自動恢復登入狀態
onMounted(() => authStore.initializeAuth())
</script>

<template>
  <RouterView />
</template>
```

---

## 驗收檢查

| Store | 測試案例 | 預期結果 |
|-------|---------|---------|
| useAuthStore | 登入後重新整理 | token 從 localStorage 恢復，自動取得 user |
| useAuthStore | logout() | token 清除，user 為 null |
| useMarketStore | fetchOverview() | overview 更新 |
| useStockStore | fetchStock('2330') | currentStock 更新 |
| useStockStore | fetchStock('9999') | error = '找不到股票代號 9999' |
| useWatchlistStore | add('2330') | watchlist 新增一筆 |
| useWatchlistStore | remove('2330') | watchlist 移除該筆 |

---

## 注意事項
- Token 存在 localStorage，App 重啟後自動恢復登入狀態
- `initializeAuth()` 在 App.vue `onMounted` 呼叫，確保頁面初始化時 user 資料已就緒
- Store 的錯誤只記錄 warning log，不拋錯（避免頁面 crash）
- `useWatchlistStore.add/remove` 拋錯（讓頁面元件可顯示錯誤訊息）


---

---
name: FC-02-vue-router-navigation-guard
description: 建立 apps/web 的 Vue Router 完整路由設定與 Navigation Guard。包含所有頁面路由定義、requiresAuth meta 保護、已登入跳過登入頁、記憶 redirect URL、document.title 更新、scrollBehavior。需在 FC-01 完成後執行。
---

# FC-02｜Vue Router + Navigation Guard

## 角色
前端工程師 C — 功能頁面 + Admin

## 輸入
- FC-01 完成（useAuthStore）
- FB-05 完成（apps/web 骨架，已有 router/index.ts 骨架）

## 輸出
- `src/router/index.ts` 完整路由設定（更新 FB-05 的骨架版本）

---

## 執行步驟

### Step 1｜router/index.ts（完整版）

```typescript
// apps/web/src/router/index.ts
import {
  createRouter, createWebHistory,
  type RouteRecordRaw, type NavigationGuardNext,
  type RouteLocationNormalized,
} from 'vue-router'

// ── 路由定義 ──
const routes: RouteRecordRaw[] = [
  // DefaultLayout 下的頁面
  {
    path: '/',
    component: () => import('@/layouts/DefaultLayout.vue'),
    children: [
      {
        path: '',
        name: 'home',
        component: () => import('@/views/Home/index.vue'),
        meta: { title: '大盤總覽' },
      },
      {
        path: 'stocks/:id',
        name: 'stock-detail',
        component: () => import('@/views/Stock/index.vue'),
        meta: { title: '個股詳情' },
      },
      {
        path: 'institutional',
        name: 'institutional',
        component: () => import('@/views/Institutional/index.vue'),
        meta: { title: '法人動向' },
      },
      {
        path: 'margin',
        name: 'margin',
        component: () => import('@/views/Margin/index.vue'),
        meta: { title: '融資融券' },
      },
      {
        path: 'screener',
        name: 'screener',
        component: () => import('@/views/Screener/index.vue'),
        meta: { title: '選股篩選器' },
      },
      {
        path: 'watchlist',
        name: 'watchlist',
        component: () => import('@/views/Watchlist/index.vue'),
        meta: { title: '自選股', requiresAuth: true },
      },
    ],
  },

  // AuthLayout 下的頁面（無 sidebar）
  {
    path: '/',
    component: () => import('@/layouts/AuthLayout.vue'),
    children: [
      {
        path: 'login',
        name: 'login',
        component: () => import('@/views/Auth/Login.vue'),
        meta: { title: '登入', guestOnly: true },
      },
      {
        path: 'register',
        name: 'register',
        component: () => import('@/views/Auth/Register.vue'),
        meta: { title: '註冊', guestOnly: true },
      },
      {
        path: 'auth/callback',
        name: 'auth-callback',
        component: () => import('@/views/Auth/Callback.vue'),
        meta: { title: '登入中…' },
      },
    ],
  },

  // 404 fallback
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/views/NotFound.vue'),
    meta: { title: '頁面不存在' },
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(_to, _from, savedPosition) {
    if (savedPosition) return savedPosition
    return { top: 0, behavior: 'smooth' }
  },
})

// ── Navigation Guard ──
router.beforeEach(async (
  to: RouteLocationNormalized,
  _from: RouteLocationNormalized,
  next: NavigationGuardNext,
) => {
  // 動態 import 避免循環依賴（Pinia 需在 app 初始化後才可用）
  const { useAuthStore } = await import('@/stores/auth.store')
  const authStore = useAuthStore()

  // 需要登入的頁面
  if (to.meta['requiresAuth'] && !authStore.isLoggedIn) {
    next({ name: 'login', query: { redirect: to.fullPath } })
    return
  }

  // 已登入不能訪問登入/註冊頁（guestOnly）
  if (to.meta['guestOnly'] && authStore.isLoggedIn) {
    next({ name: 'home' })
    return
  }

  next()
})

// ── 更新 document.title ──
const APP_NAME = '台股盤後資料站'

router.afterEach((to) => {
  const title = to.meta['title'] as string | undefined
  document.title = title ? `${title} — ${APP_NAME}` : APP_NAME
})

export default router
```

---

### Step 2｜views/NotFound.vue

```vue
<!-- apps/web/src/views/NotFound.vue -->
<script setup lang="ts">
import { useRouter } from 'vue-router'
const router = useRouter()
</script>

<template>
  <div class="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
    <div class="text-6xl">📊</div>
    <h1 class="text-2xl font-bold text-gray-800">找不到此頁面</h1>
    <p class="text-sm text-gray-400">您訪問的頁面不存在或已移除</p>
    <button
      class="mt-2 rounded-lg bg-up px-6 py-2.5 text-sm font-medium text-white hover:bg-up/90"
      @click="router.push('/')"
    >
      回到首頁
    </button>
  </div>
</template>
```

---

## 路由結構總覽

| 路徑 | 名稱 | 說明 | 保護 |
|------|------|------|------|
| `/` | home | 大盤總覽 | 公開 |
| `/stocks/:id` | stock-detail | 個股詳情 | 公開 |
| `/institutional` | institutional | 法人動向 | 公開 |
| `/margin` | margin | 融資融券 | 公開 |
| `/screener` | screener | 選股篩選器 | 公開 |
| `/watchlist` | watchlist | 自選股 | 🔒 requiresAuth |
| `/login` | login | 登入 | 👤 guestOnly |
| `/register` | register | 註冊 | 👤 guestOnly |
| `/auth/callback` | auth-callback | Google OAuth 回調 | 公開 |
| `/*` | not-found | 404 | 公開 |

---

## 驗收檢查

| 項目 | 測試方式 | 預期結果 |
|------|---------|---------|
| 未登入訪問 `/watchlist` | 直接輸入 URL | 導向 `/login?redirect=/watchlist` |
| 登入後自動 redirect | 登入後 | 導向 `/watchlist` |
| 已登入訪問 `/login` | 已登入狀態訪問 | 導向首頁 |
| 404 頁面 | 訪問 `/not-exist` | 顯示 404 元件 |
| document.title | 訪問法人動向頁 | `法人動向 — 台股盤後資料站` |
| scrollBehavior | 頁面切換 | 捲動至頂部 |

---

## 注意事項
- `beforeEach` 使用 `await import()` 動態引入 store，避免 Pinia 在 router 初始化前被使用
- `guestOnly` meta 確保已登入使用者不會看到登入頁（自動導回首頁）
- redirect URL 存在 query string（`?redirect=/watchlist`），登入後由 Auth/Callback 頁面讀取並導向
- `scrollBehavior` 的 `savedPosition` 支援瀏覽器上/下一頁時恢復捲動位置


---

---
name: FC-03-margin-page
description: 建立融資融券頁面（views/Margin/index.vue），包含融資增減排行 DataTable、高券資比篩選 DataTable、日期/市場篩選列。點擊股票代號可導向個股頁。需在 FB-05、FA-06 完成後執行。
---

# FC-03｜融資融券頁

## 角色
前端工程師 C — 功能頁面 + Admin

## 輸入
- FB-05 完成（apps/web 骨架）
- FA-06 完成（DataTable）
- FA-04 完成（stockApi.getMarginRanking、getHighRatioStocks）

## 輸出
- `apps/web/src/views/Margin/index.vue` 完整融資融券頁

---

## 執行步驟

### Step 1｜views/Margin/index.vue

```vue
<!-- apps/web/src/views/Margin/index.vue -->
<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { stockApi } from '@taiwan-stock/api-client'
import type { MarginRankingItem, HighRatioItem, Market } from '@taiwan-stock/types'
import {
  DataTable, AppSelect, AppButton, LoadingSkeleton, EmptyState,
} from '@taiwan-stock/ui'

// ── 融資增減排行 ──
const rankingData = ref<MarginRankingItem[]>([])
const rankingLoading = ref(false)
const rankingOrder = ref<'increase' | 'decrease'>('increase')
const market = ref<Market>('ALL')

// ── 高券資比篩選 ──
const highRatioData = ref<HighRatioItem[]>([])
const highRatioLoading = ref(false)
const ratioThreshold = ref(30)

const router = useRouter()

const marketOptions = [
  { label: '全部', value: 'ALL' },
  { label: '上市 TWSE', value: 'TWSE' },
  { label: '上櫃 TPEX', value: 'TPEX' },
]

const thresholdOptions = [
  { label: '≥ 20%', value: 20 },
  { label: '≥ 30%', value: 30 },
  { label: '≥ 40%', value: 40 },
  { label: '≥ 50%', value: 50 },
]

// ── 排行榜欄位 ──
const rankingColumns = [
  { key: 'rank', label: '#', width: 'w-8' },
  { key: 'stockId', label: '代號', align: 'left' as const },
  { key: 'stockName', label: '名稱', align: 'left' as const },
  { key: 'marginBalance', label: '融資餘額(張)', align: 'right' as const, sortable: true },
  { key: 'marginChange', label: '增減(張)', align: 'right' as const, sortable: true },
  { key: 'marginChangeRate', label: '增減率', align: 'right' as const, sortable: true },
  { key: 'latestClose', label: '收盤', align: 'right' as const },
]

// ── 高券資比欄位 ──
const highRatioColumns = [
  { key: 'rank', label: '#', width: 'w-8' },
  { key: 'stockId', label: '代號', align: 'left' as const },
  { key: 'stockName', label: '名稱', align: 'left' as const },
  { key: 'marginBalance', label: '融資餘額(張)', align: 'right' as const, sortable: true },
  { key: 'shortBalance', label: '融券餘額(張)', align: 'right' as const, sortable: true },
  { key: 'ratio', label: '券資比', align: 'right' as const, sortable: true },
  { key: 'latestClose', label: '收盤', align: 'right' as const },
]

function addRank<T>(data: T[]): (T & { rank: number })[] {
  return data.map((item, i) => ({ ...item, rank: i + 1 }))
}

async function loadRanking(): Promise<void> {
  rankingLoading.value = true
  try {
    rankingData.value = await stockApi.getMarginRanking({
      order: rankingOrder.value,
      market: market.value,
      limit: 30,
    })
  } catch (e) {
    console.warn('[Margin] loadRanking failed', e)
  } finally {
    rankingLoading.value = false
  }
}

async function loadHighRatio(): Promise<void> {
  highRatioLoading.value = true
  try {
    highRatioData.value = await stockApi.getHighRatioStocks({
      threshold: ratioThreshold.value,
      market: market.value,
      limit: 30,
    })
  } catch (e) {
    console.warn('[Margin] loadHighRatio failed', e)
  } finally {
    highRatioLoading.value = false
  }
}

onMounted(() => { loadRanking(); loadHighRatio() })
watch([market, rankingOrder], loadRanking)
watch([market, ratioThreshold], loadHighRatio)

function goToStock(id: string): void {
  router.push({ name: 'stock-detail', params: { id } })
}

function fmtChange(v: number): string {
  return `${v >= 0 ? '+' : ''}${v.toLocaleString()}`
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-xl font-bold text-gray-900">融資融券</h1>
    </div>

    <!-- 篩選列 -->
    <div class="flex flex-wrap items-center gap-3 rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
      <AppSelect v-model="market" :options="marketOptions" class="w-36" />
    </div>

    <!-- 融資增減排行 -->
    <div class="rounded-xl border border-gray-100 bg-white shadow-sm">
      <div class="flex items-center justify-between border-b border-gray-100 px-4 py-3">
        <h2 class="text-sm font-semibold text-gray-700">融資增減排行（前 30）</h2>
        <div class="flex rounded-lg border border-gray-200 overflow-hidden">
          <button
            :class="['px-3 py-1.5 text-xs font-medium', rankingOrder === 'increase' ? 'bg-up text-white' : 'bg-white text-gray-500']"
            @click="rankingOrder = 'increase'"
          >增加最多</button>
          <button
            :class="['px-3 py-1.5 text-xs font-medium', rankingOrder === 'decrease' ? 'bg-down text-white' : 'bg-white text-gray-500']"
            @click="rankingOrder = 'decrease'"
          >減少最多</button>
        </div>
      </div>
      <div class="p-2">
        <LoadingSkeleton v-if="rankingLoading" type="table" :rows="10" />
        <DataTable
          v-else
          :columns="rankingColumns"
          :data="addRank(rankingData)"
          row-key="stockId"
          empty-text="目前無融資資料"
          :on-row-click="(row) => goToStock(row.stockId)"
        >
          <template #cell-rank="{ value }">
            <span :class="['font-mono text-xs font-semibold', (value as number) <= 3 ? 'text-up' : 'text-gray-400']">
              {{ value }}
            </span>
          </template>
          <template #cell-stockId="{ value }">
            <span class="font-mono text-sm font-semibold text-blue-600 cursor-pointer hover:underline">{{ value }}</span>
          </template>
          <template #cell-marginBalance="{ value }">
            <span class="font-mono text-xs">{{ (value as number).toLocaleString() }}</span>
          </template>
          <template #cell-marginChange="{ value }">
            <span :class="['font-mono text-xs font-semibold', (value as number) >= 0 ? 'text-up' : 'text-down']">
              {{ fmtChange(value as number) }}
            </span>
          </template>
          <template #cell-marginChangeRate="{ value }">
            <span :class="['font-mono text-xs', (value as number) >= 0 ? 'text-up' : 'text-down']">
              {{ (value as number) >= 0 ? '+' : '' }}{{ (value as number).toFixed(2) }}%
            </span>
          </template>
          <template #cell-latestClose="{ value }">
            <span class="font-mono text-xs">{{ (value as number).toFixed(2) }}</span>
          </template>
        </DataTable>
      </div>
    </div>

    <!-- 高券資比篩選 -->
    <div class="rounded-xl border border-gray-100 bg-white shadow-sm">
      <div class="flex items-center justify-between border-b border-gray-100 px-4 py-3">
        <h2 class="text-sm font-semibold text-gray-700">高券資比篩選</h2>
        <div class="flex items-center gap-2">
          <span class="text-xs text-gray-500">券資比下限</span>
          <AppSelect v-model="ratioThreshold" :options="thresholdOptions" class="w-24" />
          <span class="text-xs text-gray-400">共 <strong class="text-gray-700">{{ highRatioData.length }}</strong> 支</span>
        </div>
      </div>
      <div class="p-2">
        <LoadingSkeleton v-if="highRatioLoading" type="table" :rows="8" />
        <EmptyState
          v-else-if="!highRatioLoading && highRatioData.length === 0"
          :title="`目前無券資比 ≥ ${ratioThreshold}% 的股票`"
          icon="filter"
        />
        <DataTable
          v-else
          :columns="highRatioColumns"
          :data="addRank(highRatioData)"
          row-key="stockId"
          :on-row-click="(row) => goToStock(row.stockId)"
        >
          <template #cell-rank="{ value }">
            <span :class="['font-mono text-xs font-semibold', (value as number) <= 3 ? 'text-up' : 'text-gray-400']">{{ value }}</span>
          </template>
          <template #cell-stockId="{ value }">
            <span class="font-mono text-sm font-semibold text-blue-600 cursor-pointer hover:underline">{{ value }}</span>
          </template>
          <template #cell-marginBalance="{ value }">
            <span class="font-mono text-xs">{{ (value as number).toLocaleString() }}</span>
          </template>
          <template #cell-shortBalance="{ value }">
            <span class="font-mono text-xs">{{ (value as number).toLocaleString() }}</span>
          </template>
          <template #cell-ratio="{ value }">
            <span class="font-mono text-xs font-semibold"
              :class="(value as number) >= 50 ? 'text-up' : (value as number) >= 30 ? 'text-amber-500' : 'text-gray-700'">
              {{ (value as number).toFixed(1) }}%
            </span>
          </template>
          <template #cell-latestClose="{ value }">
            <span class="font-mono text-xs">{{ (value as number).toFixed(2) }}</span>
          </template>
        </DataTable>
      </div>
    </div>
  </div>
</template>
```

---

## 驗收檢查

| 項目 | 測試案例 | 預期結果 |
|------|---------|---------|
| 融資排行 | 頁面載入 | 顯示融資增加最多前 30 |
| 切換減少最多 | 點擊「減少最多」| 重新載入，marginChange 由小到大 |
| 市場篩選 | 切換 TPEX | 重新載入 |
| 高券資比 | 預設 30% | 只顯示 ratio ≥ 30 的股票 |
| 高券資比 | 切換 50% | 篩選更嚴格，結果更少 |
| 超過 50% | ratio 顯示顏色 | 紅色（高風險提示）|
| 點擊股票 | 任意行 | 導向 `/stocks/:id` |
| 空狀態 | 無符合資料 | EmptyState 顯示 |

---

## 注意事項
- 高券資比顏色三段：≥50% 紅色（高風險）、≥30% 橘色（注意）、<30% 灰色
- `addRank()` 是純函式，每次重新計算排名（因 DataTable 可能排序後序號不同）
- 兩個 DataTable 共用同一個 `market` 篩選，切換市場兩個都重新載入


---

---
name: FC-04-screener-page
description: 建立選股篩選器頁面（views/Screener/index.vue），包含多條件篩選表單（Zod 驗證）、結果 DataTable（可排序、點擊進入個股頁）、CSV 匯出功能。需在 FB-05、FA-03、FA-06 完成後執行。
---

# FC-04｜選股篩選器頁

## 角色
前端工程師 C — 功能頁面 + Admin

## 輸入
- FB-05 完成（apps/web 骨架）
- FA-03 完成（screenerFilterSchema）
- FA-06 完成（DataTable、ChangePercent）
- FA-04 完成（stockApi.screenStocks）

## 輸出
- `apps/web/src/views/Screener/index.vue` 完整選股篩選器

---

## 執行步驟

### Step 1｜views/Screener/index.vue

```vue
<!-- apps/web/src/views/Screener/index.vue -->
<script setup lang="ts">
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { stockApi } from '@taiwan-stock/api-client'
import { screenerFilterSchema } from '@taiwan-stock/zod-schemas'
import type { ScreenerResult, Market } from '@taiwan-stock/types'
import {
  DataTable, AppInput, AppSelect, AppButton,
  ChangePercent, LoadingSkeleton, EmptyState,
} from '@taiwan-stock/ui'
import type { ZodError } from 'zod'

const router = useRouter()

const results = ref<ScreenerResult[]>([])
const total = ref(0)
const isLoading = ref(false)
const hasSearched = ref(false)
const errors = ref<Record<string, string>>({})

// ── 篩選條件（reactive 方便雙向綁定）──
const filter = reactive({
  priceMin: '' as string | number,
  priceMax: '' as string | number,
  changeMin: '' as string | number,
  changeMax: '' as string | number,
  volumeMin: '' as string | number,
  foreignNetMin: '' as string | number,
  trustNetMin: '' as string | number,
  marginChangeMin: '' as string | number,
  market: 'ALL' as Market,
  sector: '',
})

const marketOptions = [
  { label: '全部', value: 'ALL' },
  { label: '上市 TWSE', value: 'TWSE' },
  { label: '上櫃 TPEX', value: 'TPEX' },
]

// ── 結果欄位設定 ──
const columns = [
  { key: 'stockId', label: '代號', align: 'left' as const },
  { key: 'stockName', label: '名稱', align: 'left' as const },
  { key: 'market', label: '市場', align: 'center' as const },
  { key: 'close', label: '收盤', align: 'right' as const, sortable: true },
  { key: 'changePct', label: '漲跌幅', align: 'right' as const, sortable: true },
  { key: 'volume', label: '成交量(張)', align: 'right' as const, sortable: true },
  { key: 'foreignNet', label: '外資', align: 'right' as const, sortable: true },
]

// ── 將空字串過濾掉，只送有值的條件 ──
function buildFilterPayload() {
  const toNum = (v: string | number) => v === '' ? undefined : Number(v)
  return {
    priceMin: toNum(filter.priceMin),
    priceMax: toNum(filter.priceMax),
    changeMin: toNum(filter.changeMin),
    changeMax: toNum(filter.changeMax),
    volumeMin: toNum(filter.volumeMin),
    foreignNetMin: toNum(filter.foreignNetMin),
    trustNetMin: toNum(filter.trustNetMin),
    marginChangeMin: toNum(filter.marginChangeMin),
    market: filter.market !== 'ALL' ? filter.market : undefined,
    sector: filter.sector || undefined,
  }
}

async function onSubmit(): Promise<void> {
  errors.value = {}

  // Zod 驗證
  const payload = buildFilterPayload()
  const result = screenerFilterSchema.safeParse(payload)

  if (!result.success) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of result.error.issues) {
      const field = issue.path[0]?.toString() ?? 'general'
      fieldErrors[field] = issue.message
    }
    errors.value = fieldErrors
    return
  }

  isLoading.value = true
  hasSearched.value = true
  try {
    const res = await stockApi.screenStocks(result.data)
    results.value = res.items
    total.value = res.total
  } catch (e) {
    console.warn('[Screener] search failed', e)
  } finally {
    isLoading.value = false
  }
}

function onReset(): void {
  Object.assign(filter, {
    priceMin: '', priceMax: '',
    changeMin: '', changeMax: '',
    volumeMin: '', foreignNetMin: '',
    trustNetMin: '', marginChangeMin: '',
    market: 'ALL', sector: '',
  })
  results.value = []
  total.value = 0
  hasSearched.value = false
  errors.value = {}
}

function goToStock(id: string): void {
  router.push({ name: 'stock-detail', params: { id } })
}

// ── CSV 匯出 ──
function exportCsv(): void {
  const headers = ['代號', '名稱', '市場', '收盤', '漲跌幅%', '成交量(張)', '外資淨買超']
  const rows = results.value.map(r => [
    r.stockId, r.stockName, r.market,
    r.close.toFixed(2),
    r.changePct?.toFixed(2) ?? '',
    r.volume,
    r.foreignNet ?? '',
  ])

  const csvContent = [headers, ...rows]
    .map(row => row.map(v => `"${v}"`).join(','))
    .join('\n')

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `選股結果_${new Date().toLocaleDateString('zh-TW').replace(/\//g, '')}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

function fmtAmt(v: number | null): string {
  if (v == null) return '—'
  const abs = Math.abs(v)
  const sign = v >= 0 ? '+' : '-'
  if (abs >= 1e8) return `${sign}${(abs / 1e8).toFixed(1)}億`
  return `${v >= 0 ? '+' : ''}${v.toLocaleString()}`
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-xl font-bold text-gray-900">選股篩選器</h1>
    </div>

    <!-- 篩選表單 -->
    <div class="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <div class="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <!-- 股價範圍 -->
        <div>
          <p class="mb-1.5 text-xs font-medium uppercase tracking-wide text-gray-400">股價範圍（元）</p>
          <div class="flex items-center gap-2">
            <AppInput v-model="filter.priceMin" placeholder="最低" type="number" :error="errors['priceMin']" />
            <span class="text-gray-300">~</span>
            <AppInput v-model="filter.priceMax" placeholder="最高" type="number" :error="errors['priceMax']" />
          </div>
        </div>

        <!-- 漲跌幅 -->
        <div>
          <p class="mb-1.5 text-xs font-medium uppercase tracking-wide text-gray-400">漲跌幅（%）</p>
          <div class="flex items-center gap-2">
            <AppInput v-model="filter.changeMin" placeholder="-10" type="number" :error="errors['changeMin']" />
            <span class="text-gray-300">~</span>
            <AppInput v-model="filter.changeMax" placeholder="+10" type="number" :error="errors['changeMax']" />
          </div>
        </div>

        <!-- 最小成交量 -->
        <AppInput
          v-model="filter.volumeMin"
          label="最小成交量（張）"
          placeholder="例：1000"
          type="number"
          :error="errors['volumeMin']"
        />

        <!-- 外資淨買超 -->
        <AppInput
          v-model="filter.foreignNetMin"
          label="外資淨買超下限（億）"
          placeholder="例：1"
          type="number"
          :error="errors['foreignNetMin']"
        />

        <!-- 投信淨買超 -->
        <AppInput
          v-model="filter.trustNetMin"
          label="投信淨買超下限（億）"
          placeholder="例：0.5"
          type="number"
          :error="errors['trustNetMin']"
        />

        <!-- 市場別 -->
        <AppSelect v-model="filter.market" :options="marketOptions" label="市場別" />
      </div>

      <!-- 按鈕列 -->
      <div class="flex items-center gap-3">
        <AppButton :loading="isLoading" type="button" @click="onSubmit">
          🔍 開始篩選
        </AppButton>
        <AppButton variant="ghost" type="button" @click="onReset">
          清除條件
        </AppButton>
      </div>
    </div>

    <!-- 結果 -->
    <div v-if="hasSearched" class="rounded-xl border border-gray-100 bg-white shadow-sm">
      <div class="flex items-center justify-between border-b border-gray-100 px-4 py-3">
        <span class="text-sm text-gray-500">
          找到 <strong class="text-gray-900">{{ total }}</strong> 支符合條件
          <span v-if="total >= 200" class="ml-1 text-xs text-amber-500">（顯示前 200 筆）</span>
        </span>
        <AppButton
          v-if="results.length > 0"
          variant="outline"
          size="sm"
          @click="exportCsv"
        >
          ↓ 匯出 CSV
        </AppButton>
      </div>
      <div class="p-2">
        <LoadingSkeleton v-if="isLoading" type="table" :rows="10" />
        <EmptyState
          v-else-if="results.length === 0"
          title="無符合條件的股票"
          description="請調整篩選條件後重新搜尋"
          icon="filter"
        />
        <DataTable
          v-else
          :columns="columns"
          :data="results"
          row-key="stockId"
          :on-row-click="(row) => goToStock(row.stockId)"
        >
          <template #cell-stockId="{ value }">
            <span class="font-mono text-sm font-semibold text-blue-600 cursor-pointer hover:underline">{{ value }}</span>
          </template>
          <template #cell-close="{ value }">
            <span class="font-mono text-sm">{{ (value as number).toFixed(2) }}</span>
          </template>
          <template #cell-changePct="{ value }">
            <ChangePercent :value="value as number | null" />
          </template>
          <template #cell-volume="{ value }">
            <span class="font-mono text-xs">{{ (value as number).toLocaleString() }}</span>
          </template>
          <template #cell-foreignNet="{ value }">
            <span
              v-if="value != null"
              :class="['font-mono text-xs', (value as number) >= 0 ? 'text-up' : 'text-down']"
            >{{ fmtAmt(value as number) }}</span>
            <span v-else class="text-gray-300">—</span>
          </template>
        </DataTable>
      </div>
    </div>
  </div>
</template>
```

---

## 驗收檢查

| 項目 | 測試案例 | 預期結果 |
|------|---------|---------|
| 空條件篩選 | 直接點擊篩選 | 回傳所有股票（≤200）|
| 股價篩選 | priceMin=500 | close 均 ≥ 500 |
| 跨欄位驗證 | priceMin=1000, priceMax=100 | 顯示「股價下限不能大於上限」|
| 漲跌幅篩選 | changeMin=1, changeMax=5 | changePct 在 1~5% 之間 |
| CSV 匯出 | 點擊匯出 | 下載含 BOM 的 UTF-8 CSV |
| 點擊股票 | 點擊任意行 | 導向 `/stocks/:id` |
| 清除條件 | 點擊清除 | 表單清空，結果消失 |
| 結果 ≥ 200 | 空條件 | 顯示「（顯示前 200 筆）」提示 |

---

## 注意事項
- `'\uFEFF'` BOM 字元確保 Excel 開啟 CSV 時中文不亂碼
- 外資淨買超欄位為 nullable（無法人資料的股票），顯示「—」
- Zod `.safeParse()` 不拋錯，用 `result.error.issues` 取得各欄位錯誤訊息
- `toNum()` 將空字串轉為 `undefined`，確保不傳送空篩選條件給 API


---

---
name: FC-05-watchlist-page
description: 建立自選股頁面（views/Watchlist/index.vue），顯示追蹤清單含最新報價與漲跌幅、每檔股票最新新聞、移除自選股確認對話框、備註編輯功能。需在 FC-01 完成後執行，需登入才可訪問。
---

# FC-05｜自選股頁

## 角色
前端工程師 C — 功能頁面 + Admin

## 輸入
- FC-01 完成（useWatchlistStore）
- FA-06 完成（StockPriceTag、DataTable）
- FA-07 完成（NewsCard）

## 輸出
- `apps/web/src/views/Watchlist/index.vue` 完整自選股頁（需登入）

---

## 執行步驟

### Step 1｜views/Watchlist/index.vue

```vue
<!-- apps/web/src/views/Watchlist/index.vue -->
<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useWatchlistStore } from '@/stores/watchlist.store'
import { stockApi } from '@taiwan-stock/api-client'
import type { WatchlistItem, StockLatestQuote, NewsItem } from '@taiwan-stock/types'
import {
  StockPriceTag, AppButton, AppModal, AppInput,
  LoadingSkeleton, EmptyState, NewsCard,
} from '@taiwan-stock/ui'

const router = useRouter()
const watchlistStore = useWatchlistStore()
const { watchlist, isLoading } = storeToRefs(watchlistStore)

// 各股票最新報價
const quotesMap = ref<Record<string, StockLatestQuote>>({})
// 各股票最新一則新聞
const newsMap = ref<Record<string, NewsItem | null>>({})
const loadingQuotes = ref(false)

// 移除確認 Dialog
const removeTarget = ref<string | null>(null)
const removeLoading = ref(false)

// 備註編輯 Dialog
const editTarget = ref<WatchlistItem | null>(null)
const editNote = ref('')
const editLoading = ref(false)

onMounted(async () => {
  await watchlistStore.fetchWatchlist()
  await loadQuotesAndNews()
})

async function loadQuotesAndNews(): Promise<void> {
  if (!watchlist.value.length) return
  loadingQuotes.value = true
  try {
    // 並行載入所有股票的報價與新聞
    await Promise.allSettled(
      watchlist.value.map(async (item) => {
        const [stock, news] = await Promise.allSettled([
          stockApi.getStockDetail(item.stockId),
          stockApi.getStockNews(item.stockId, { limit: 1 }),
        ])
        if (stock.status === 'fulfilled') {
          quotesMap.value[item.stockId] = stock.value
        }
        if (news.status === 'fulfilled' && news.value.items.length > 0) {
          newsMap.value[item.stockId] = news.value.items[0] ?? null
        } else {
          newsMap.value[item.stockId] = null
        }
      })
    )
  } finally {
    loadingQuotes.value = false
  }
}

async function confirmRemove(): Promise<void> {
  if (!removeTarget.value) return
  removeLoading.value = true
  try {
    await watchlistStore.remove(removeTarget.value)
    delete quotesMap.value[removeTarget.value]
    delete newsMap.value[removeTarget.value]
    removeTarget.value = null
  } catch {
    alert('移除失敗，請稍後再試')
  } finally {
    removeLoading.value = false
  }
}

function openEdit(item: WatchlistItem): void {
  editTarget.value = item
  editNote.value = item.note ?? ''
}

async function saveNote(): Promise<void> {
  if (!editTarget.value) return
  editLoading.value = true
  try {
    await watchlistStore.updateNote(editTarget.value.stockId, editNote.value || null)
    editTarget.value = null
  } catch {
    alert('儲存失敗，請稍後再試')
  } finally {
    editLoading.value = false
  }
}

function goToStock(id: string): void {
  router.push({ name: 'stock-detail', params: { id } })
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-xl font-bold text-gray-900">自選股</h1>
      <span class="text-sm text-gray-400">{{ watchlist.length }} 支追蹤中</span>
    </div>

    <!-- Loading -->
    <div v-if="isLoading" class="space-y-3">
      <LoadingSkeleton v-for="i in 4" :key="i" type="card" />
    </div>

    <!-- 空狀態 -->
    <EmptyState
      v-else-if="!isLoading && watchlist.length === 0"
      title="還沒有追蹤任何股票"
      description="在個股頁點擊「加入自選」開始追蹤"
      icon="star"
    >
      <template #action>
        <AppButton variant="outline" size="sm" @click="router.push('/')">
          前往探索
        </AppButton>
      </template>
    </EmptyState>

    <!-- 自選股列表 -->
    <div v-else class="space-y-4">
      <div
        v-for="item in watchlist"
        :key="item.stockId"
        class="rounded-xl border border-gray-100 bg-white shadow-sm transition-shadow hover:shadow"
      >
        <!-- 股票頭部 -->
        <div class="flex items-center gap-3 border-b border-gray-50 p-4">
          <!-- 代號 + 名稱（可點擊）-->
          <div
            class="flex cursor-pointer items-center gap-2 flex-1"
            @click="goToStock(item.stockId)"
          >
            <span class="font-mono text-sm font-bold text-blue-600 hover:underline">
              {{ item.stockId }}
            </span>
            <span class="font-medium text-gray-800">
              {{ quotesMap[item.stockId]?.name ?? '載入中…' }}
            </span>
          </div>

          <!-- 報價 -->
          <div class="text-right">
            <LoadingSkeleton v-if="loadingQuotes && !quotesMap[item.stockId]" type="text" :rows="1" />
            <StockPriceTag
              v-else-if="quotesMap[item.stockId]?.latestQuote"
              :price="quotesMap[item.stockId]!.latestQuote!.close"
              :change-pct="quotesMap[item.stockId]!.latestQuote!.changePct"
              size="sm"
            />
          </div>

          <!-- 操作按鈕 -->
          <div class="flex items-center gap-2 ml-2">
            <button
              class="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
              title="編輯備註"
              @click="openEdit(item)"
            >✏️</button>
            <button
              class="rounded-md p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-500"
              title="移除"
              @click="removeTarget = item.stockId"
            >🗑️</button>
          </div>
        </div>

        <!-- 備註 -->
        <div v-if="item.note" class="border-b border-gray-50 px-4 py-2">
          <span class="text-xs text-gray-400">備註：</span>
          <span class="text-xs text-gray-600">{{ item.note }}</span>
        </div>

        <!-- 最新一則新聞 -->
        <div class="px-2">
          <LoadingSkeleton v-if="loadingQuotes && !(item.stockId in newsMap)" type="list" :rows="1" />
          <NewsCard v-else-if="newsMap[item.stockId]" :news="newsMap[item.stockId]!" />
          <p v-else class="px-2 py-3 text-xs text-gray-300">暫無相關新聞</p>
        </div>
      </div>
    </div>

    <!-- 移除確認 Modal -->
    <AppModal
      :open="!!removeTarget"
      title="確認移除"
      size="sm"
      @close="removeTarget = null"
    >
      <p class="text-sm text-gray-600">
        確定要從自選股中移除
        <strong class="font-mono text-gray-900">{{ removeTarget }}</strong> 嗎？
      </p>
      <template #footer>
        <div class="flex justify-end gap-2">
          <AppButton variant="ghost" @click="removeTarget = null">取消</AppButton>
          <AppButton variant="destructive" :loading="removeLoading" @click="confirmRemove">
            確認移除
          </AppButton>
        </div>
      </template>
    </AppModal>

    <!-- 備註編輯 Modal -->
    <AppModal
      :open="!!editTarget"
      title="編輯備註"
      size="sm"
      @close="editTarget = null"
    >
      <div class="space-y-3">
        <p class="text-xs text-gray-400">
          {{ editTarget?.stockId }} 的備註（最多 200 字）
        </p>
        <AppInput
          v-model="editNote"
          placeholder="輸入備註，例：長期持有"
          :label="''"
        />
      </div>
      <template #footer>
        <div class="flex justify-end gap-2">
          <AppButton variant="ghost" @click="editTarget = null">取消</AppButton>
          <AppButton :loading="editLoading" @click="saveNote">儲存</AppButton>
        </div>
      </template>
    </AppModal>
  </div>
</template>
```

---

## 驗收檢查

| 項目 | 測試案例 | 預期結果 |
|------|---------|---------|
| 空自選股 | 未加入任何股票 | EmptyState 含「前往探索」按鈕 |
| 自選股列表 | 有追蹤股票 | 顯示代號、名稱、收盤、漲跌幅 |
| 最新新聞 | 有相關新聞 | 顯示最新一則 NewsCard |
| 移除按鈕 | 點擊 🗑️ | 確認 Modal 彈出 |
| 確認移除 | Modal 點確認 | 股票從清單消失 |
| 取消移除 | Modal 點取消 | 清單不變 |
| 備註編輯 | 點擊 ✏️ | 編輯 Modal 彈出，顯示現有備註 |
| 儲存備註 | 輸入後點儲存 | 備註更新，Modal 關閉 |
| 清空備註 | 刪除內容後儲存 | 備註變為 null（不顯示備註列）|

---

## 注意事項
- `Promise.allSettled` 確保單一股票載入失敗不影響其他股票
- 報價 + 新聞並行載入（`Promise.allSettled` 內再用 `Promise.allSettled`）
- 移除後需同時清除 `quotesMap` 和 `newsMap` 的對應記錄，避免 stale data
- 備註送空字串時轉為 `null`（`editNote.value || null`），後端儲存為 null


---

---
name: FC-06-auth-pages
description: 建立登入（Login.vue）、註冊（Register.vue）、Google OAuth Callback（Callback.vue）三個認證頁面。包含 Zod 表單驗證、GoogleLoginButton、錯誤訊息顯示、callback token 解析存入 store。需在 FC-01、FC-02、FA-03、FA-07 完成後執行。
---

# FC-06｜登入 / 註冊 / Callback 頁

## 角色
前端工程師 C — 功能頁面 + Admin

## 輸入
- FC-01 完成（useAuthStore）
- FC-02 完成（Vue Router，含 guestOnly guard）
- FA-03 完成（loginSchema、registerSchema）
- FA-07 完成（GoogleLoginButton）

## 輸出
- `views/Auth/Login.vue`
- `views/Auth/Register.vue`
- `views/Auth/Callback.vue`

---

## 執行步驟

### Step 1｜views/Auth/Login.vue

```vue
<!-- apps/web/src/views/Auth/Login.vue -->
<script setup lang="ts">
import { ref, reactive } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth.store'
import { loginSchema } from '@taiwan-stock/zod-schemas'
import { authApi } from '@taiwan-stock/api-client'
import { AppInput, AppButton, GoogleLoginButton } from '@taiwan-stock/ui'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()

const form = reactive({ email: '', password: '' })
const errors = ref<Record<string, string>>({})
const serverError = ref('')
const isLoading = ref(false)
const googleLoading = ref(false)

async function onSubmit(): Promise<void> {
  errors.value = {}
  serverError.value = ''

  // Zod 驗證
  const result = loginSchema.safeParse(form)
  if (!result.success) {
    for (const issue of result.error.issues) {
      const field = issue.path[0]?.toString() ?? ''
      errors.value[field] = issue.message
    }
    return
  }

  isLoading.value = true
  try {
    await authStore.login({ email: form.email, password: form.password })
    // 登入成功：導向 redirect 或首頁
    const redirect = route.query['redirect'] as string | undefined
    await router.push(redirect ?? '/')
  } catch (e: unknown) {
    const msg = (e as { response?: { data?: { error?: { message?: string } } } })
      ?.response?.data?.error?.message
    serverError.value = msg ?? '登入失敗，請確認帳號與密碼'
  } finally {
    isLoading.value = false
  }
}

function onGoogleLogin(): void {
  googleLoading.value = true
  window.location.href = authApi.getGoogleAuthUrl()
}
</script>

<template>
  <div class="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
    <h2 class="mb-1 text-lg font-bold text-gray-900">歡迎回來</h2>
    <p class="mb-5 text-sm text-gray-400">登入以使用自選股與個人化功能</p>

    <!-- Tab 切換（登入/註冊）-->
    <div class="mb-5 flex overflow-hidden rounded-lg border border-gray-200">
      <span class="flex-1 bg-up py-2 text-center text-sm font-semibold text-white">登入</span>
      <router-link
        to="/register"
        class="flex-1 py-2 text-center text-sm font-medium text-gray-500 hover:bg-gray-50"
      >註冊</router-link>
    </div>

    <!-- 錯誤訊息 -->
    <div v-if="serverError" class="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">
      {{ serverError }}
    </div>

    <!-- 表單 -->
    <form class="space-y-4" @submit.prevent="onSubmit">
      <AppInput
        v-model="form.email"
        label="電子郵件"
        type="email"
        placeholder="your@email.com"
        :error="errors['email']"
      />
      <AppInput
        v-model="form.password"
        label="密碼"
        type="password"
        placeholder="請輸入密碼"
        :error="errors['password']"
      />
      <AppButton
        type="submit"
        :loading="isLoading"
        class="w-full"
      >
        登入
      </AppButton>
    </form>

    <!-- 分隔線 -->
    <div class="relative my-5">
      <div class="absolute inset-0 flex items-center">
        <span class="w-full border-t border-gray-100" />
      </div>
      <div class="relative flex justify-center">
        <span class="bg-white px-3 text-xs text-gray-400">或</span>
      </div>
    </div>

    <!-- Google 登入 -->
    <GoogleLoginButton
      :loading="googleLoading"
      :full-width="true"
      @click="onGoogleLogin"
    />
  </div>
</template>
```

---

### Step 2｜views/Auth/Register.vue

```vue
<!-- apps/web/src/views/Auth/Register.vue -->
<script setup lang="ts">
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth.store'
import { registerSchema } from '@taiwan-stock/zod-schemas'
import { authApi } from '@taiwan-stock/api-client'
import { AppInput, AppButton, GoogleLoginButton } from '@taiwan-stock/ui'

const router = useRouter()
const authStore = useAuthStore()

const form = reactive({ email: '', password: '', confirmPassword: '', nickname: '' })
const errors = ref<Record<string, string>>({})
const serverError = ref('')
const isLoading = ref(false)
const googleLoading = ref(false)

async function onSubmit(): Promise<void> {
  errors.value = {}
  serverError.value = ''

  const result = registerSchema.safeParse(form)
  if (!result.success) {
    for (const issue of result.error.issues) {
      const field = issue.path[0]?.toString() ?? ''
      errors.value[field] = issue.message
    }
    return
  }

  isLoading.value = true
  try {
    await authStore.register({
      email: form.email,
      password: form.password,
      nickname: form.nickname,
    })
    await router.push('/')
  } catch (e: unknown) {
    const status = (e as { response?: { status?: number } })?.response?.status
    const msg = (e as { response?: { data?: { error?: { message?: string } } } })
      ?.response?.data?.error?.message
    if (status === 409) {
      serverError.value = '此 Email 已被註冊，請直接登入'
    } else {
      serverError.value = msg ?? '註冊失敗，請稍後再試'
    }
  } finally {
    isLoading.value = false
  }
}

function onGoogleLogin(): void {
  googleLoading.value = true
  window.location.href = authApi.getGoogleAuthUrl()
}
</script>

<template>
  <div class="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
    <h2 class="mb-1 text-lg font-bold text-gray-900">建立帳號</h2>
    <p class="mb-5 text-sm text-gray-400">免費使用自選股與個人化功能</p>

    <!-- Tab 切換 -->
    <div class="mb-5 flex overflow-hidden rounded-lg border border-gray-200">
      <router-link
        to="/login"
        class="flex-1 py-2 text-center text-sm font-medium text-gray-500 hover:bg-gray-50"
      >登入</router-link>
      <span class="flex-1 bg-up py-2 text-center text-sm font-semibold text-white">註冊</span>
    </div>

    <div v-if="serverError" class="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">
      {{ serverError }}
    </div>

    <form class="space-y-4" @submit.prevent="onSubmit">
      <AppInput
        v-model="form.nickname"
        label="暱稱"
        placeholder="請輸入您的暱稱"
        :error="errors['nickname']"
      />
      <AppInput
        v-model="form.email"
        label="電子郵件"
        type="email"
        placeholder="your@email.com"
        :error="errors['email']"
      />
      <AppInput
        v-model="form.password"
        label="密碼"
        type="password"
        placeholder="至少 8 字元，含大小寫與數字"
        :error="errors['password']"
      />
      <AppInput
        v-model="form.confirmPassword"
        label="確認密碼"
        type="password"
        placeholder="再次輸入密碼"
        :error="errors['confirmPassword']"
      />
      <AppButton type="submit" :loading="isLoading" class="w-full">
        建立帳號
      </AppButton>
    </form>

    <div class="relative my-5">
      <div class="absolute inset-0 flex items-center">
        <span class="w-full border-t border-gray-100" />
      </div>
      <div class="relative flex justify-center">
        <span class="bg-white px-3 text-xs text-gray-400">或</span>
      </div>
    </div>

    <GoogleLoginButton :loading="googleLoading" :full-width="true" @click="onGoogleLogin" />
  </div>
</template>
```

---

### Step 3｜views/Auth/Callback.vue（Google OAuth 回調）

```vue
<!-- apps/web/src/views/Auth/Callback.vue -->
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth.store'
import { authApi } from '@taiwan-stock/api-client'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()

const error = ref('')

onMounted(async () => {
  const accessToken = route.query['access_token'] as string | undefined
  const refreshToken = route.query['refresh_token'] as string | undefined
  const errorParam = route.query['error'] as string | undefined

  // 後端傳回錯誤
  if (errorParam) {
    error.value = 'Google 登入失敗，請重試'
    setTimeout(() => router.push('/login'), 3000)
    return
  }

  // 缺少 token
  if (!accessToken || !refreshToken) {
    error.value = '登入資訊不完整，請重試'
    setTimeout(() => router.push('/login'), 3000)
    return
  }

  try {
    // 存入 store
    authStore.setTokens(accessToken, refreshToken)
    // 取得使用者資料
    await authStore.fetchMe()
    // 導向原本要訪問的頁面或首頁
    const redirect = route.query['redirect'] as string | undefined
    await router.replace(redirect ?? '/')
  } catch {
    error.value = '登入處理失敗，請重試'
    authStore.clearTokens()
    setTimeout(() => router.push('/login'), 3000)
  }
})
</script>

<template>
  <div class="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center">
    <!-- 錯誤狀態 -->
    <template v-if="error">
      <div class="text-4xl">❌</div>
      <p class="text-sm font-medium text-red-600">{{ error }}</p>
      <p class="text-xs text-gray-400">3 秒後自動導向登入頁…</p>
    </template>

    <!-- 載入中 -->
    <template v-else>
      <div class="h-8 w-8 animate-spin rounded-full border-4 border-up/20 border-t-up" />
      <p class="text-sm text-gray-500">登入中，請稍候…</p>
    </template>
  </div>
</template>
```

---

## 驗收檢查

| 頁面 | 測試案例 | 預期結果 |
|------|---------|---------|
| Login | 正確帳密 | 登入成功，導向首頁或 redirect |
| Login | 錯誤密碼 | 顯示「帳號或密碼不正確」|
| Login | email 格式錯誤 | 顯示 Zod 驗證錯誤（欄位下方）|
| Register | 正確資料 | 註冊成功，自動登入導向首頁 |
| Register | 已存在 Email | 409 → 顯示「此 Email 已被註冊」|
| Register | 密碼不一致 | 顯示「兩次輸入的密碼不一致」|
| Register | 弱密碼 | 顯示強度規則錯誤訊息 |
| Google 登入 | 點擊按鈕 | 導向 Google 授權頁 |
| Callback | 帶正確 token | 存入 store，導向首頁 |
| Callback | 帶 error param | 顯示錯誤，3 秒後導向登入頁 |
| Callback | 缺少 token | 顯示錯誤，3 秒後導向登入頁 |

---

## 注意事項
- Zod 驗證錯誤顯示在對應欄位下方，伺服器錯誤顯示在表單頂部
- `serverError` 使用 HTTP status code 做差異化處理（409 顯示特定訊息）
- Callback 頁面使用 `router.replace()` 而非 `push()`，避免使用者按返回鍵回到 callback 頁
- Google login 使用 `window.location.href` 直接導向，而非 `router.push()`（需要瀏覽器導向）


---

---
name: FC-07-admin-dashboard
description: 初始化 apps/admin 後台管理應用並建立儀表板頁面。包含 Vite + Vue3 初始化、管理員登入保護（Basic Auth）、儀表板顯示服務健康狀態卡片與爬蟲執行摘要統計。需在 FA-01 完成後執行。
---

# FC-07｜Admin 初始化 + 儀表板

## 角色
前端工程師 C — 功能頁面 + Admin

## 輸入
- FA-01 完成（Monorepo 骨架）
- FA-05 完成（AppButton 等基礎元件）

## 輸出
- `apps/admin` 可啟動的 Vue3 後台管理（port 3003）
- Admin Layout（暗色系）
- 儀表板頁面（服務狀態 + 爬蟲摘要）

---

## 目錄結構

```
apps/admin/
├── package.json
├── tsconfig.json
├── vite.config.ts
├── index.html
└── src/
    ├── main.ts
    ├── App.vue
    ├── router/index.ts
    ├── stores/admin.store.ts
    ├── layouts/AdminLayout.vue
    └── views/
        ├── Dashboard/index.vue
        ├── CrawlerStatus/index.vue
        ├── DataHealth/index.vue
        └── UserManagement/index.vue
```

---

## 執行步驟

### Step 1｜package.json

```json
// apps/admin/package.json
{
  "name": "@taiwan-stock/admin",
  "version": "0.0.0",
  "private": true,
  "scripts": {
    "dev": "vite --port 3003",
    "build": "vue-tsc --noEmit && vite build",
    "lint": "eslint src --ext .vue,.ts",
    "type-check": "vue-tsc --noEmit"
  },
  "dependencies": {
    "vue": "^3.4.0",
    "vue-router": "^4.3.0",
    "pinia": "^2.1.0",
    "axios": "^1.7.0",
    "@taiwan-stock/ui": "workspace:*"
  },
  "devDependencies": {
    "@taiwan-stock/tsconfig": "workspace:*",
    "@taiwan-stock/eslint-config": "workspace:*",
    "@taiwan-stock/tailwind-config": "workspace:*",
    "@vitejs/plugin-vue": "^5.0.0",
    "autoprefixer": "^10.4.0",
    "tailwindcss": "^3.4.0",
    "typescript": "^5.4.0",
    "vite": "^5.2.0",
    "vue-tsc": "^2.0.0"
  }
}
```

---

### Step 2｜vite.config.ts

```typescript
// apps/admin/vite.config.ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

export default defineConfig({
  plugins: [vue()],
  resolve: { alias: { '@': resolve(__dirname, 'src') } },
  server: {
    port: 3003,
    proxy: {
      '/api': { target: 'http://localhost:3002', changeOrigin: true },
    },
  },
})
```

---

### Step 3｜stores/admin.store.ts

```typescript
// apps/admin/src/stores/admin.store.ts
import { defineStore } from 'pinia'
import { ref } from 'vue'
import axios from 'axios'

interface ServiceStatus {
  name: string
  status: 'ok' | 'error' | 'unknown'
  latency?: number
}

interface CrawlerLog {
  id: number
  crawlerName: string
  runAt: string
  status: 'success' | 'failed' | 'partial'
  recordsCount: number | null
  errorMessage: string | null
  durationMs: number | null
}

export const useAdminStore = defineStore('admin', () => {
  const services = ref<ServiceStatus[]>([])
  const todayLogs = ref<CrawlerLog[]>([])
  const isLoading = ref(false)

  async function checkServices(): Promise<void> {
    const endpoints = [
      { name: 'Stock API', url: 'http://localhost:3002/health' },
      { name: 'Auth Service', url: 'http://localhost:3001/health' },
    ]

    services.value = await Promise.all(
      endpoints.map(async ({ name, url }) => {
        const start = Date.now()
        try {
          await axios.get(url, { timeout: 3000 })
          return { name, status: 'ok' as const, latency: Date.now() - start }
        } catch {
          return { name, status: 'error' as const }
        }
      })
    )
  }

  async function fetchTodayLogs(): Promise<void> {
    isLoading.value = true
    try {
      const { data } = await axios.get('/api/admin/crawler-logs/today')
      todayLogs.value = data
    } catch {
      // 若 admin API 不存在，使用空陣列
      todayLogs.value = []
    } finally {
      isLoading.value = false
    }
  }

  return { services, todayLogs, isLoading, checkServices, fetchTodayLogs }
})
```

---

### Step 4｜layouts/AdminLayout.vue

```vue
<!-- apps/admin/src/layouts/AdminLayout.vue -->
<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

const navItems = [
  { name: 'dashboard', label: '儀表板', icon: '📊' },
  { name: 'crawler-status', label: '爬蟲監控', icon: '🕷️' },
  { name: 'data-health', label: '資料健康', icon: '🔬' },
  { name: 'user-management', label: '會員管理', icon: '👥' },
]
</script>

<template>
  <div class="flex min-h-screen bg-gray-950 text-white">
    <!-- Sidebar -->
    <aside class="w-52 flex-shrink-0 border-r border-white/10 bg-gray-900">
      <!-- Logo -->
      <div class="border-b border-white/10 px-5 py-4">
        <div class="font-mono text-sm font-bold text-up">台股盤後站</div>
        <div class="text-xs text-gray-500">Admin Panel</div>
      </div>

      <!-- Nav -->
      <nav class="p-3 space-y-1">
        <router-link
          v-for="item in navItems"
          :key="item.name"
          :to="{ name: item.name }"
          :class="[
            'flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm transition-colors',
            route.name === item.name
              ? 'bg-white/10 text-white font-medium'
              : 'text-gray-400 hover:bg-white/5 hover:text-white',
          ]"
        >
          <span>{{ item.icon }}</span>
          <span>{{ item.label }}</span>
        </router-link>
      </nav>
    </aside>

    <!-- Main -->
    <main class="flex-1 overflow-auto">
      <!-- Top bar -->
      <header class="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-white/10 bg-gray-950/80 px-6 backdrop-blur">
        <h1 class="text-sm font-semibold text-white/80">
          {{ route.meta['title'] ?? 'Admin' }}
        </h1>
        <span class="font-mono text-xs text-gray-500">
          {{ new Date().toLocaleString('zh-TW') }}
        </span>
      </header>

      <div class="p-6">
        <RouterView />
      </div>
    </main>
  </div>
</template>
```

---

### Step 5｜views/Dashboard/index.vue

```vue
<!-- apps/admin/src/views/Dashboard/index.vue -->
<script setup lang="ts">
import { onMounted, computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useAdminStore } from '@/stores/admin.store'

const adminStore = useAdminStore()
const { services, todayLogs, isLoading } = storeToRefs(adminStore)

onMounted(() => {
  adminStore.checkServices()
  adminStore.fetchTodayLogs()
})

const todaySummary = computed(() => {
  const success = todayLogs.value.filter(l => l.status === 'success').length
  const failed = todayLogs.value.filter(l => l.status === 'failed').length
  const totalRecords = todayLogs.value.reduce((s, l) => s + (l.recordsCount ?? 0), 0)
  return { success, failed, totalRecords }
})
</script>

<template>
  <div class="space-y-6">
    <!-- 服務狀態 -->
    <section>
      <h2 class="mb-3 text-xs font-bold uppercase tracking-wide text-gray-500">服務狀態</h2>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div
          v-for="svc in services"
          :key="svc.name"
          class="rounded-xl border border-white/10 bg-gray-900 p-4"
        >
          <div class="mb-2 flex items-center justify-between">
            <span class="text-sm text-gray-300">{{ svc.name }}</span>
            <span
              :class="['h-2.5 w-2.5 rounded-full', svc.status === 'ok' ? 'bg-green-400' : 'bg-red-400']"
            />
          </div>
          <div
            :class="['text-lg font-semibold', svc.status === 'ok' ? 'text-green-400' : 'text-red-400']"
          >
            {{ svc.status === 'ok' ? '正常運行' : '服務異常' }}
          </div>
          <div v-if="svc.latency" class="mt-0.5 font-mono text-xs text-gray-500">
            {{ svc.latency }}ms
          </div>
        </div>

        <!-- Crawler（從 log 判斷）-->
        <div class="rounded-xl border border-white/10 bg-gray-900 p-4">
          <div class="mb-2 flex items-center justify-between">
            <span class="text-sm text-gray-300">Crawler</span>
            <span
              :class="[
                'h-2.5 w-2.5 rounded-full',
                todaySummary.failed > 0 ? 'bg-yellow-400' : 'bg-green-400',
              ]"
            />
          </div>
          <div
            :class="['text-lg font-semibold', todaySummary.failed > 0 ? 'text-yellow-400' : 'text-green-400']"
          >
            {{ todaySummary.failed > 0 ? `${todaySummary.failed} 筆失敗` : '全部正常' }}
          </div>
        </div>
      </div>
    </section>

    <!-- 今日爬蟲摘要 -->
    <section>
      <h2 class="mb-3 text-xs font-bold uppercase tracking-wide text-gray-500">今日爬蟲摘要</h2>
      <div class="grid grid-cols-3 gap-3">
        <div class="rounded-xl border border-white/10 bg-gray-900 p-4 text-center">
          <div class="font-mono text-3xl font-bold text-green-400">{{ todaySummary.success }}</div>
          <div class="mt-1 text-xs text-gray-500">成功執行</div>
        </div>
        <div class="rounded-xl border border-white/10 bg-gray-900 p-4 text-center">
          <div class="font-mono text-3xl font-bold" :class="todaySummary.failed > 0 ? 'text-red-400' : 'text-gray-500'">
            {{ todaySummary.failed }}
          </div>
          <div class="mt-1 text-xs text-gray-500">執行失敗</div>
        </div>
        <div class="rounded-xl border border-white/10 bg-gray-900 p-4 text-center">
          <div class="font-mono text-3xl font-bold text-blue-400">{{ todaySummary.totalRecords.toLocaleString() }}</div>
          <div class="mt-1 text-xs text-gray-500">寫入筆數</div>
        </div>
      </div>
    </section>

    <!-- 最近爬蟲執行 -->
    <section>
      <h2 class="mb-3 text-xs font-bold uppercase tracking-wide text-gray-500">今日執行紀錄</h2>
      <div v-if="isLoading" class="text-sm text-gray-500">載入中…</div>
      <div v-else class="rounded-xl border border-white/10 bg-gray-900 overflow-hidden">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-white/10">
              <th class="px-4 py-2.5 text-left text-xs text-gray-500">爬蟲</th>
              <th class="px-4 py-2.5 text-left text-xs text-gray-500">時間</th>
              <th class="px-4 py-2.5 text-center text-xs text-gray-500">狀態</th>
              <th class="px-4 py-2.5 text-right text-xs text-gray-500">筆數</th>
              <th class="px-4 py-2.5 text-right text-xs text-gray-500">耗時</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="log in todayLogs"
              :key="log.id"
              class="border-b border-white/5 hover:bg-white/5"
            >
              <td class="px-4 py-2.5 font-mono text-xs text-gray-300">{{ log.crawlerName }}</td>
              <td class="px-4 py-2.5 font-mono text-xs text-gray-400">
                {{ new Date(log.runAt).toLocaleTimeString('zh-TW') }}
              </td>
              <td class="px-4 py-2.5 text-center">
                <span
                  :class="[
                    'inline-block rounded px-2 py-0.5 text-xs font-medium',
                    log.status === 'success' ? 'bg-green-900/50 text-green-400' :
                    log.status === 'failed' ? 'bg-red-900/50 text-red-400' :
                    'bg-yellow-900/50 text-yellow-400',
                  ]"
                >
                  {{ log.status === 'success' ? '成功' : log.status === 'failed' ? '失敗' : '部分' }}
                </span>
              </td>
              <td class="px-4 py-2.5 text-right font-mono text-xs text-gray-300">
                {{ log.recordsCount?.toLocaleString() ?? '—' }}
              </td>
              <td class="px-4 py-2.5 text-right font-mono text-xs text-gray-400">
                {{ log.durationMs ? `${(log.durationMs / 1000).toFixed(1)}s` : '—' }}
              </td>
            </tr>
            <tr v-if="todayLogs.length === 0">
              <td colspan="5" class="py-8 text-center text-sm text-gray-600">今日尚無爬蟲執行紀錄</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
```

---

### Step 6｜router/index.ts

```typescript
// apps/admin/src/router/index.ts
import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory('/admin'),
  routes: [
    {
      path: '/',
      component: () => import('@/layouts/AdminLayout.vue'),
      children: [
        { path: '', name: 'dashboard', component: () => import('@/views/Dashboard/index.vue'), meta: { title: '儀表板' } },
        { path: 'crawler', name: 'crawler-status', component: () => import('@/views/CrawlerStatus/index.vue'), meta: { title: '爬蟲監控' } },
        { path: 'data-health', name: 'data-health', component: () => import('@/views/DataHealth/index.vue'), meta: { title: '資料健康' } },
        { path: 'users', name: 'user-management', component: () => import('@/views/UserManagement/index.vue'), meta: { title: '會員管理' } },
      ],
    },
  ],
})

export default router
```

---

## 驗收檢查

| 項目 | 測試方式 | 預期結果 |
|------|---------|---------|
| Admin 啟動 | `pnpm dev` | `http://localhost:3003` 顯示儀表板 |
| 服務狀態 | 後端啟動 | Stock API / Auth Service 顯示「正常運行」|
| 服務狀態 | 後端關閉 | 顯示「服務異常」|
| 今日摘要 | 有爬蟲 log | 顯示成功/失敗/筆數 |
| 暗色 Layout | 查看樣式 | 深色背景，Sidebar 明顯 |
| 路由導覽 | 點擊 Sidebar | 正確切換頁面 |

---

## 注意事項
- Admin 使用 `/admin` 作為 base URL，在 Nginx 設定對應 `/admin/` 路由
- 服務健康檢查直接呼叫各服務的 `/health`，timeout 3 秒
- 若後端無 `/api/admin/crawler-logs/today` 端點，`todayLogs` 靜默為空陣列
- Admin 頁面不設密碼保護（由 Nginx 或 IP 白名單限制存取即可）


---

---
name: FC-08-admin-crawler-monitor
description: 建立 Admin 爬蟲監控頁面（views/CrawlerStatus/index.vue），顯示各爬蟲最後執行時間與狀態、最近 N 次執行紀錄表格、失敗率趨勢圖（ECharts）、手動觸發爬蟲按鈕、每 60 秒自動刷新。需在 FC-07 完成後執行。
---

# FC-08｜Admin 爬蟲監控頁

## 角色
前端工程師 C — 功能頁面 + Admin

## 輸入
- FC-07 完成（Admin 骨架、AdminLayout）
- FB-01 完成（useECharts）

## 輸出
- `apps/admin/src/views/CrawlerStatus/index.vue`

---

## 執行步驟

### Step 1｜views/CrawlerStatus/index.vue

```vue
<!-- apps/admin/src/views/CrawlerStatus/index.vue -->
<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import axios from 'axios'
import { useECharts } from '@taiwan-stock/charts'
import { STOCK_COLORS } from '@taiwan-stock/charts'
import type { ECOption } from '@taiwan-stock/charts'

interface CrawlerLog {
  id: number
  crawlerName: string
  runAt: string
  status: 'success' | 'failed' | 'partial'
  recordsCount: number | null
  errorMessage: string | null
  durationMs: number | null
}

interface CrawlerSummary {
  crawlerName: string
  lastRunAt: string | null
  lastStatus: 'success' | 'failed' | 'partial' | 'never'
  lastRecords: number | null
}

const logs = ref<CrawlerLog[]>([])
const summaries = ref<CrawlerSummary[]>([])
const isLoading = ref(false)
const triggerLoading = ref<string | null>(null)
const triggerResult = ref<{ crawler: string; success: boolean; message: string } | null>(null)

const { chartContainer, setOption, isReady } = useECharts()

let autoRefreshTimer: ReturnType<typeof setInterval> | null = null

// ── 已知爬蟲清單（用於顯示未執行的爬蟲）──
const KNOWN_CRAWLERS = [
  'MarketIndexCrawler', 'TWSEDailyQuoteCrawler', 'TPEXDailyQuoteCrawler',
  'InstitutionalCrawler', 'InstitutionalTPEXCrawler',
  'MarginTradingCrawler', 'MarginTradingTPEXCrawler', 'SectorCrawler',
  'MOPSNewsCrawler', 'CnyesNewsCrawler', 'YahooFinanceNewsCrawler',
  'MoneyDJNewsCrawler', 'TWSeAnnouncementCrawler',
]

async function fetchData(): Promise<void> {
  isLoading.value = true
  try {
    const { data } = await axios.get<CrawlerLog[]>('/api/admin/crawler-logs?limit=50')
    logs.value = data

    // 計算各爬蟲最後執行摘要
    const latestMap = new Map<string, CrawlerLog>()
    for (const log of data) {
      if (!latestMap.has(log.crawlerName)) {
        latestMap.set(log.crawlerName, log)
      }
    }

    summaries.value = KNOWN_CRAWLERS.map(name => {
      const latest = latestMap.get(name)
      return {
        crawlerName: name,
        lastRunAt: latest?.runAt ?? null,
        lastStatus: latest?.status ?? 'never',
        lastRecords: latest?.recordsCount ?? null,
      }
    })
  } catch {
    // API 不存在時，使用模擬資料
    summaries.value = KNOWN_CRAWLERS.map(name => ({
      crawlerName: name,
      lastRunAt: null,
      lastStatus: 'never' as const,
      lastRecords: null,
    }))
  } finally {
    isLoading.value = false
  }
}

async function triggerCrawler(crawlerName: string): Promise<void> {
  if (triggerLoading.value) return
  if (!confirm(`確定要手動執行 ${crawlerName}？`)) return

  triggerLoading.value = crawlerName
  triggerResult.value = null
  try {
    const { data } = await axios.post('/api/admin/trigger-crawler', { crawlerName })
    triggerResult.value = { crawler: crawlerName, success: true, message: `執行完成，寫入 ${data.count} 筆` }
    await fetchData()
  } catch {
    triggerResult.value = { crawler: crawlerName, success: false, message: '觸發失敗' }
  } finally {
    triggerLoading.value = null
  }
}

// ── 失敗率趨勢圖 ──
const failureChartOption = computed((): ECOption => {
  if (!logs.value.length) return {}

  // 最近 7 天每日失敗次數
  const last7Days: string[] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    last7Days.push(d.toISOString().split('T')[0]!)
  }

  const failureByDay = last7Days.map(date => {
    const dayLogs = logs.value.filter(l => l.runAt.startsWith(date))
    const failed = dayLogs.filter(l => l.status === 'failed').length
    return failed
  })

  return {
    backgroundColor: 'transparent',
    grid: { top: 16, right: 16, bottom: 32, left: 36 },
    xAxis: {
      type: 'category',
      data: last7Days.map(d => d.slice(5)),  // 只顯示 MM-DD
      axisLabel: { color: '#6B7280', fontSize: 11 },
      axisLine: { lineStyle: { color: '#374151' } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      axisLabel: { color: '#6B7280', fontSize: 11 },
      splitLine: { lineStyle: { color: '#1F2937', type: 'dashed' } },
    },
    series: [{
      type: 'bar',
      data: failureByDay.map(v => ({
        value: v,
        itemStyle: { color: v > 0 ? STOCK_COLORS.up : '#374151' },
      })),
      barMaxWidth: 24,
    }],
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#111827',
      borderColor: 'transparent',
      textStyle: { color: '#fff', fontSize: 12 },
      formatter: (p: unknown) => {
        const ps = p as { name: string; value: number }[]
        return `${ps[0]?.name}：<b>${ps[0]?.value} 次失敗</b>`
      },
    },
  }
})

watch([isReady, () => logs.value.length], ([ready]) => {
  if (ready) setOption(failureChartOption.value, true)
})

onMounted(() => {
  fetchData()
  autoRefreshTimer = setInterval(fetchData, 60_000) // 每 60 秒刷新
})

onUnmounted(() => {
  if (autoRefreshTimer) clearInterval(autoRefreshTimer)
})

function statusColor(status: string): string {
  return { success: 'text-green-400', failed: 'text-red-400', partial: 'text-yellow-400', never: 'text-gray-600' }[status] ?? 'text-gray-500'
}

function statusLabel(status: string): string {
  return { success: '✓ 成功', failed: '✗ 失敗', partial: '△ 部分', never: '— 未執行' }[status] ?? '?'
}

function relativeTime(dateStr: string | null): string {
  if (!dateStr) return '從未執行'
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return '剛剛'
  if (mins < 60) return `${mins} 分鐘前`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} 小時前`
  return `${Math.floor(hours / 24)} 天前`
}
</script>

<template>
  <div class="space-y-6">
    <!-- 觸發結果提示 -->
    <div
      v-if="triggerResult"
      :class="['rounded-lg p-3 text-sm', triggerResult.success ? 'bg-green-900/30 text-green-400' : 'bg-red-900/30 text-red-400']"
    >
      [{{ triggerResult.crawler }}] {{ triggerResult.message }}
      <button class="ml-3 text-xs opacity-60 hover:opacity-100" @click="triggerResult = null">✕</button>
    </div>

    <!-- 各爬蟲最後狀態 -->
    <section>
      <h2 class="mb-3 text-xs font-bold uppercase tracking-wide text-gray-500">爬蟲狀態</h2>
      <div class="rounded-xl border border-white/10 bg-gray-900 overflow-hidden">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-white/10">
              <th class="px-4 py-2.5 text-left text-xs text-gray-500">爬蟲名稱</th>
              <th class="px-4 py-2.5 text-left text-xs text-gray-500">最後執行</th>
              <th class="px-4 py-2.5 text-center text-xs text-gray-500">狀態</th>
              <th class="px-4 py-2.5 text-right text-xs text-gray-500">筆數</th>
              <th class="px-4 py-2.5 text-center text-xs text-gray-500">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="s in summaries"
              :key="s.crawlerName"
              class="border-b border-white/5"
            >
              <td class="px-4 py-2.5 font-mono text-xs text-gray-200">{{ s.crawlerName }}</td>
              <td class="px-4 py-2.5 text-xs text-gray-400">{{ relativeTime(s.lastRunAt) }}</td>
              <td class="px-4 py-2.5 text-center">
                <span :class="['font-mono text-xs font-semibold', statusColor(s.lastStatus)]">
                  {{ statusLabel(s.lastStatus) }}
                </span>
              </td>
              <td class="px-4 py-2.5 text-right font-mono text-xs text-gray-400">
                {{ s.lastRecords?.toLocaleString() ?? '—' }}
              </td>
              <td class="px-4 py-2.5 text-center">
                <button
                  :disabled="!!triggerLoading"
                  class="rounded px-2 py-1 text-xs font-medium text-gray-400 hover:bg-white/10 hover:text-white disabled:opacity-30"
                  @click="triggerCrawler(s.crawlerName)"
                >
                  {{ triggerLoading === s.crawlerName ? '執行中…' : '▶ 觸發' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- 失敗率趨勢圖 -->
    <section>
      <h2 class="mb-3 text-xs font-bold uppercase tracking-wide text-gray-500">近 7 日失敗次數</h2>
      <div class="rounded-xl border border-white/10 bg-gray-900 p-4">
        <div ref="chartContainer" style="height: 160px" class="w-full" />
      </div>
    </section>

    <!-- 最近 50 筆執行紀錄 -->
    <section>
      <div class="mb-3 flex items-center justify-between">
        <h2 class="text-xs font-bold uppercase tracking-wide text-gray-500">最近執行紀錄</h2>
        <button
          class="text-xs text-gray-500 hover:text-white"
          @click="fetchData"
        >↻ 刷新</button>
      </div>
      <div class="rounded-xl border border-white/10 bg-gray-900 overflow-hidden">
        <table class="w-full text-xs">
          <thead>
            <tr class="border-b border-white/10">
              <th class="px-4 py-2 text-left text-gray-500">爬蟲</th>
              <th class="px-4 py-2 text-left text-gray-500">執行時間</th>
              <th class="px-4 py-2 text-center text-gray-500">狀態</th>
              <th class="px-4 py-2 text-right text-gray-500">筆數</th>
              <th class="px-4 py-2 text-right text-gray-500">耗時</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="log in logs" :key="log.id" class="border-b border-white/5 hover:bg-white/5">
              <td class="px-4 py-2 font-mono text-gray-300">{{ log.crawlerName }}</td>
              <td class="px-4 py-2 font-mono text-gray-400">
                {{ new Date(log.runAt).toLocaleString('zh-TW') }}
              </td>
              <td class="px-4 py-2 text-center">
                <span :class="['font-semibold', statusColor(log.status)]">
                  {{ statusLabel(log.status) }}
                </span>
              </td>
              <td class="px-4 py-2 text-right font-mono text-gray-300">
                {{ log.recordsCount?.toLocaleString() ?? '—' }}
              </td>
              <td class="px-4 py-2 text-right font-mono text-gray-400">
                {{ log.durationMs ? `${(log.durationMs / 1000).toFixed(1)}s` : '—' }}
              </td>
            </tr>
            <tr v-if="!logs.length">
              <td colspan="5" class="py-8 text-center text-gray-600">無執行紀錄</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
```

---

## 驗收檢查

| 項目 | 測試案例 | 預期結果 |
|------|---------|---------|
| 爬蟲狀態列表 | 有 log 資料 | 顯示最後執行時間、狀態、筆數 |
| 未執行爬蟲 | 從未執行的爬蟲 | 顯示「— 未執行」|
| 手動觸發 | 點擊「▶ 觸發」| confirm dialog，確認後執行 |
| 觸發結果 | 執行完成 | 頂部顯示成功/失敗訊息 |
| 失敗率圖 | 有失敗紀錄 | 紅色柱狀圖 |
| 自動刷新 | 等待 60 秒 | 資料自動更新 |
| 手動刷新 | 點擊「↻ 刷新」| 立即重新載入 |

---

## 注意事項
- 失敗率圖的柱狀：有失敗顯示紅色，無失敗顯示暗灰色（不引起誤解）
- `onUnmounted` 清除 `setInterval` 避免記憶體洩漏
- 手動觸發使用 `confirm()` 瀏覽器原生對話框防止誤觸
- 若後端無 admin API，所有資料靜默為空陣列（不 crash）


---

---
name: FC-09-admin-data-health-users
description: 建立 Admin 資料健康檢查頁（DataHealth）與會員管理頁（UserManagement）。資料健康頁顯示各資料表最新資料日期、缺漏交易日偵測。會員管理頁顯示使用者列表、停用/啟用帳號。需在 FC-07 完成後執行。
---

# FC-09｜Admin 資料健康 + 會員管理

## 角色
前端工程師 C — 功能頁面 + Admin

## 輸入
- FC-07 完成（Admin 骨架、AdminLayout）

## 輸出
- `apps/admin/src/views/DataHealth/index.vue`
- `apps/admin/src/views/UserManagement/index.vue`

---

## 執行步驟

### Step 1｜views/DataHealth/index.vue

```vue
<!-- apps/admin/src/views/DataHealth/index.vue -->
<script setup lang="ts">
import { ref, onMounted } from 'vue'
import axios from 'axios'

interface TableHealth {
  tableName: string
  label: string
  latestDate: string | null
  expectedDate: string
  isHealthy: boolean
  missingDays: number
}

const tableHealth = ref<TableHealth[]>([])
const missingDays = ref<string[]>([])
const isLoading = ref(false)

// 預期各資料表今日應有資料
const TABLE_CONFIG = [
  { tableName: 'daily_quotes', label: '每日行情' },
  { tableName: 'market_index', label: '大盤指數' },
  { tableName: 'institutional_trading', label: '三大法人' },
  { tableName: 'margin_trading', label: '融資融券' },
  { tableName: 'sector_performance', label: '類股指數' },
  { tableName: 'news', label: '新聞資料' },
]

async function fetchHealth(): Promise<void> {
  isLoading.value = true
  try {
    const { data } = await axios.get<{
      tables: TableHealth[]
      missingTradingDays: string[]
    }>('/api/admin/data-health')
    tableHealth.value = data.tables
    missingDays.value = data.missingTradingDays
  } catch {
    // 模擬資料（API 不存在時）
    const today = new Date().toISOString().split('T')[0]!
    tableHealth.value = TABLE_CONFIG.map(t => ({
      ...t,
      latestDate: null,
      expectedDate: today,
      isHealthy: false,
      missingDays: 0,
    }))
    missingDays.value = []
  } finally {
    isLoading.value = false
  }
}

onMounted(fetchHealth)

function daysBehind(latest: string | null, expected: string): number {
  if (!latest) return 999
  const diff = new Date(expected).getTime() - new Date(latest).getTime()
  return Math.floor(diff / 86_400_000)
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div />
      <button
        class="rounded-lg border border-white/10 bg-gray-900 px-3 py-1.5 text-xs text-gray-400 hover:text-white"
        @click="fetchHealth"
      >↻ 重新檢查</button>
    </div>

    <!-- 各資料表最新日期 -->
    <section>
      <h2 class="mb-3 text-xs font-bold uppercase tracking-wide text-gray-500">資料表健康狀態</h2>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div
          v-for="t in tableHealth"
          :key="t.tableName"
          :class="[
            'rounded-xl border p-4',
            t.isHealthy ? 'border-green-900/50 bg-green-950/30' : 'border-red-900/50 bg-red-950/30',
          ]"
        >
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-white">{{ t.label }}</span>
            <span :class="['text-lg', t.isHealthy ? '✅' : '❌']">
              {{ t.isHealthy ? '✅' : '❌' }}
            </span>
          </div>
          <div class="mt-2">
            <div class="font-mono text-xs text-gray-400">
              最新：<span :class="t.isHealthy ? 'text-green-400' : 'text-red-400'">
                {{ t.latestDate ?? '無資料' }}
              </span>
            </div>
            <div v-if="!t.isHealthy && t.latestDate" class="mt-0.5 font-mono text-xs text-red-400">
              落後 {{ daysBehind(t.latestDate, t.expectedDate) }} 天
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 缺漏交易日 -->
    <section>
      <h2 class="mb-3 text-xs font-bold uppercase tracking-wide text-gray-500">
        缺漏交易日
        <span v-if="missingDays.length" class="ml-2 rounded-full bg-red-900/50 px-2 py-0.5 text-xs text-red-400">
          {{ missingDays.length }} 天
        </span>
      </h2>
      <div class="rounded-xl border border-white/10 bg-gray-900 p-4">
        <div v-if="isLoading" class="text-sm text-gray-500">檢查中…</div>
        <div v-else-if="missingDays.length === 0" class="text-sm text-green-400">
          ✓ 近 30 個交易日資料完整
        </div>
        <div v-else class="space-y-1">
          <p class="mb-2 text-xs text-gray-500">以下交易日缺少 daily_quotes 資料：</p>
          <div class="flex flex-wrap gap-2">
            <span
              v-for="d in missingDays"
              :key="d"
              class="rounded bg-red-900/40 px-2 py-1 font-mono text-xs text-red-300"
            >{{ d }}</span>
          </div>
          <p class="mt-3 text-xs text-gray-500">
            可使用補爬指令：<code class="rounded bg-gray-800 px-1.5 py-0.5 text-gray-300">
              uv run python scripts/backfill.py --crawler twse_daily --date YYYY-MM-DD
            </code>
          </p>
        </div>
      </div>
    </section>
  </div>
</template>
```

---

### Step 2｜views/UserManagement/index.vue

```vue
<!-- apps/admin/src/views/UserManagement/index.vue -->
<script setup lang="ts">
import { ref, onMounted } from 'vue'
import axios from 'axios'

interface AdminUser {
  id: string
  email: string
  nickname: string
  authProvider: string
  isActive: boolean
  createdAt: string
}

const users = ref<AdminUser[]>([])
const isLoading = ref(false)
const toggleLoading = ref<string | null>(null)
const searchQuery = ref('')

async function fetchUsers(): Promise<void> {
  isLoading.value = true
  try {
    const { data } = await axios.get<AdminUser[]>('/api/admin/users')
    users.value = data
  } catch {
    users.value = []
  } finally {
    isLoading.value = false
  }
}

async function toggleUserStatus(userId: string, currentActive: boolean): Promise<void> {
  if (!confirm(`確定要${currentActive ? '停用' : '啟用'}此帳號？`)) return
  toggleLoading.value = userId
  try {
    await axios.patch(`/api/admin/users/${userId}`, { isActive: !currentActive })
    const user = users.value.find(u => u.id === userId)
    if (user) user.isActive = !currentActive
  } catch {
    alert('操作失敗')
  } finally {
    toggleLoading.value = null
  }
}

const filteredUsers = () =>
  users.value.filter(u =>
    u.email.includes(searchQuery.value) ||
    u.nickname.includes(searchQuery.value)
  )

onMounted(fetchUsers)

function providerLabel(p: string): string {
  return { local: '一般', google: 'Google', both: '兩者' }[p] ?? p
}
</script>

<template>
  <div class="space-y-4">
    <!-- 搜尋 + 統計 -->
    <div class="flex items-center gap-3">
      <input
        v-model="searchQuery"
        placeholder="搜尋 email 或暱稱…"
        class="h-9 rounded-lg border border-white/10 bg-gray-900 px-3 text-sm text-white placeholder-gray-600 outline-none focus:border-white/30"
      >
      <span class="text-sm text-gray-500">
        共 <strong class="text-white">{{ users.length }}</strong> 位會員
        （活躍 {{ users.filter(u => u.isActive).length }}）
      </span>
    </div>

    <!-- 使用者列表 -->
    <div class="rounded-xl border border-white/10 bg-gray-900 overflow-hidden">
      <div v-if="isLoading" class="py-8 text-center text-sm text-gray-500">載入中…</div>
      <table v-else class="w-full text-sm">
        <thead>
          <tr class="border-b border-white/10">
            <th class="px-4 py-2.5 text-left text-xs text-gray-500">Email</th>
            <th class="px-4 py-2.5 text-left text-xs text-gray-500">暱稱</th>
            <th class="px-4 py-2.5 text-center text-xs text-gray-500">登入方式</th>
            <th class="px-4 py-2.5 text-center text-xs text-gray-500">狀態</th>
            <th class="px-4 py-2.5 text-left text-xs text-gray-500">註冊時間</th>
            <th class="px-4 py-2.5 text-center text-xs text-gray-500">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="user in filteredUsers()"
            :key="user.id"
            :class="['border-b border-white/5', !user.isActive && 'opacity-50']"
          >
            <td class="px-4 py-2.5 text-gray-300">{{ user.email }}</td>
            <td class="px-4 py-2.5 text-gray-400">{{ user.nickname }}</td>
            <td class="px-4 py-2.5 text-center">
              <span class="rounded bg-gray-800 px-2 py-0.5 text-xs text-gray-400">
                {{ providerLabel(user.authProvider) }}
              </span>
            </td>
            <td class="px-4 py-2.5 text-center">
              <span :class="['font-semibold text-xs', user.isActive ? 'text-green-400' : 'text-gray-600']">
                {{ user.isActive ? '活躍' : '已停用' }}
              </span>
            </td>
            <td class="px-4 py-2.5 font-mono text-xs text-gray-500">
              {{ new Date(user.createdAt).toLocaleDateString('zh-TW') }}
            </td>
            <td class="px-4 py-2.5 text-center">
              <button
                :disabled="toggleLoading === user.id"
                :class="[
                  'rounded px-2 py-1 text-xs font-medium disabled:opacity-30',
                  user.isActive
                    ? 'text-red-400 hover:bg-red-900/30'
                    : 'text-green-400 hover:bg-green-900/30',
                ]"
                @click="toggleUserStatus(user.id, user.isActive)"
              >
                {{ toggleLoading === user.id ? '處理中' : user.isActive ? '停用' : '啟用' }}
              </button>
            </td>
          </tr>
          <tr v-if="!filteredUsers().length">
            <td colspan="6" class="py-8 text-center text-sm text-gray-600">
              {{ searchQuery ? '無符合搜尋結果' : '目前沒有會員' }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
```

---

## 驗收檢查

### 資料健康頁

| 項目 | 測試案例 | 預期結果 |
|------|---------|---------|
| 資料表卡片 | 有最新資料 | 綠色邊框 ✅ |
| 資料表卡片 | 落後 1 天 | 紅色邊框 ❌ + 「落後 1 天」|
| 缺漏交易日 | 無缺漏 | 顯示「✓ 近 30 個交易日資料完整」|
| 缺漏交易日 | 有缺漏 | 顯示缺漏日期紅色 badge + 補爬指令 |
| 重新檢查 | 點擊按鈕 | 重新呼叫 API |

### 會員管理頁

| 項目 | 測試案例 | 預期結果 |
|------|---------|---------|
| 會員列表 | 有會員資料 | 顯示 email、暱稱、登入方式 |
| 搜尋 | 輸入 email | 即時過濾結果 |
| 停用帳號 | 點擊停用 | confirm dialog，確認後該行 opacity 降低 |
| 啟用帳號 | 點擊啟用 | 恢復正常顯示 |
| 統計 | 查看頂部 | 顯示總人數與活躍人數 |

---

## 前端 C 完成後總覽（FC-01 ~ FC-09）

| Agent | 說明 |
|-------|------|
| FC-01 | Pinia stores（Auth / Market / Stock / Watchlist）|
| FC-02 | Vue Router + Navigation Guard |
| FC-03 | 融資融券頁（排行 + 高券資比）|
| FC-04 | 選股篩選器頁（Zod 驗證 + CSV 匯出）|
| FC-05 | 自選股頁（報價 + 新聞 + 移除/備註 Modal）|
| FC-06 | 登入 / 註冊 / Google Callback 頁 |
| FC-07 | Admin 初始化 + 儀表板（暗色系）|
| FC-08 | Admin 爬蟲監控（狀態 + 趨勢圖 + 手動觸發）|
| FC-09 | Admin 資料健康 + 會員管理 |

---

## 注意事項
- 資料健康頁的「缺漏交易日」只偵測 `daily_quotes` 表，是最重要的資料表
- 補爬指令直接顯示在頁面上，讓管理員複製貼上執行
- 會員搜尋是純前端過濾（`filteredUsers()`），不需 API 支援
- 停用帳號使用軟刪除（`isActive = false`），可再啟用


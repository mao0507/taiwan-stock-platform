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
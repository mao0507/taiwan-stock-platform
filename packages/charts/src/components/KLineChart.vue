<script setup lang="ts">
import { watch } from 'vue'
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
}>()

const intervals: { value: Interval; label: string }[] = [
  { value: 'daily', label: '日' },
  { value: 'weekly', label: '週' },
  { value: 'monthly', label: '月' },
]

const { chartContainer, chart, isReady } = useTradingViewChart({ height: props.height })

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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let candleSeries: any = null
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const maSeriesMap = new Map<MAKey, any>()

function initSeries(): void {
  if (!chart.value || !isReady.value) return

  for (const s of maSeriesMap.values()) chart.value.removeSeries(s)
  maSeriesMap.clear()
  if (candleSeries) { chart.value.removeSeries(candleSeries); candleSeries = null }

  candleSeries = chart.value.addSeries(CandlestickSeries, {
    upColor: STOCK_COLORS.up,
    downColor: STOCK_COLORS.down,
    borderUpColor: STOCK_COLORS.up,
    borderDownColor: STOCK_COLORS.down,
    wickUpColor: STOCK_COLORS.up,
    wickDownColor: STOCK_COLORS.down,
  })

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

watch(isReady, (ready) => { if (ready) { initSeries(); updateData() } })
watch(() => props.data, () => updateData(), { deep: false })
</script>

<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-center gap-1">
      <button
        v-for="iv in intervals"
        :key="iv.value"
        :class="[
          'rounded px-2.5 py-1 text-xs font-medium transition-colors',
          interval === iv.value ? 'bg-up text-white' : 'text-gray-500 hover:bg-gray-100',
        ]"
        @click="emit('interval-change', iv.value)"
      >
        {{ iv.label }}
      </button>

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

    <div
      ref="chartContainer"
      :style="{ height: `${height}px` }"
      class="w-full overflow-hidden rounded-lg"
    />
  </div>
</template>

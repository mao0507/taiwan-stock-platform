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
              name: 'max',
              coord: [maxIdx, maxVal],
              itemStyle: { color: STOCK_COLORS.up },
              label: { formatter: () => maxVal.toFixed(0) },
            },
            {
              name: 'min',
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

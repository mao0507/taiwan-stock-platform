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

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
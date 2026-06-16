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
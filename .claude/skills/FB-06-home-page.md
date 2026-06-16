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
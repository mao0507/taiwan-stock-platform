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
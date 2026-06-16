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
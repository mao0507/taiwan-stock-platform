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
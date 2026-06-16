---
name: FC-04-screener-page
description: 建立選股篩選器頁面（views/Screener/index.vue），包含多條件篩選表單（Zod 驗證）、結果 DataTable（可排序、點擊進入個股頁）、CSV 匯出功能。需在 FB-05、FA-03、FA-06 完成後執行。
---

# FC-04｜選股篩選器頁

## 角色
前端工程師 C — 功能頁面 + Admin

## 輸入
- FB-05 完成（apps/web 骨架）
- FA-03 完成（screenerFilterSchema）
- FA-06 完成（DataTable、ChangePercent）
- FA-04 完成（stockApi.screenStocks）

## 輸出
- `apps/web/src/views/Screener/index.vue` 完整選股篩選器

---

## 執行步驟

### Step 1｜views/Screener/index.vue

```vue
<!-- apps/web/src/views/Screener/index.vue -->
<script setup lang="ts">
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { stockApi } from '@taiwan-stock/api-client'
import { screenerFilterSchema } from '@taiwan-stock/zod-schemas'
import type { ScreenerResult, Market } from '@taiwan-stock/types'
import {
  DataTable, AppInput, AppSelect, AppButton,
  ChangePercent, LoadingSkeleton, EmptyState,
} from '@taiwan-stock/ui'
import type { ZodError } from 'zod'

const router = useRouter()

const results = ref<ScreenerResult[]>([])
const total = ref(0)
const isLoading = ref(false)
const hasSearched = ref(false)
const errors = ref<Record<string, string>>({})

// ── 篩選條件（reactive 方便雙向綁定）──
const filter = reactive({
  priceMin: '' as string | number,
  priceMax: '' as string | number,
  changeMin: '' as string | number,
  changeMax: '' as string | number,
  volumeMin: '' as string | number,
  foreignNetMin: '' as string | number,
  trustNetMin: '' as string | number,
  marginChangeMin: '' as string | number,
  market: 'ALL' as Market,
  sector: '',
})

const marketOptions = [
  { label: '全部', value: 'ALL' },
  { label: '上市 TWSE', value: 'TWSE' },
  { label: '上櫃 TPEX', value: 'TPEX' },
]

// ── 結果欄位設定 ──
const columns = [
  { key: 'stockId', label: '代號', align: 'left' as const },
  { key: 'stockName', label: '名稱', align: 'left' as const },
  { key: 'market', label: '市場', align: 'center' as const },
  { key: 'close', label: '收盤', align: 'right' as const, sortable: true },
  { key: 'changePct', label: '漲跌幅', align: 'right' as const, sortable: true },
  { key: 'volume', label: '成交量(張)', align: 'right' as const, sortable: true },
  { key: 'foreignNet', label: '外資', align: 'right' as const, sortable: true },
]

// ── 將空字串過濾掉，只送有值的條件 ──
function buildFilterPayload() {
  const toNum = (v: string | number) => v === '' ? undefined : Number(v)
  return {
    priceMin: toNum(filter.priceMin),
    priceMax: toNum(filter.priceMax),
    changeMin: toNum(filter.changeMin),
    changeMax: toNum(filter.changeMax),
    volumeMin: toNum(filter.volumeMin),
    foreignNetMin: toNum(filter.foreignNetMin),
    trustNetMin: toNum(filter.trustNetMin),
    marginChangeMin: toNum(filter.marginChangeMin),
    market: filter.market !== 'ALL' ? filter.market : undefined,
    sector: filter.sector || undefined,
  }
}

async function onSubmit(): Promise<void> {
  errors.value = {}

  // Zod 驗證
  const payload = buildFilterPayload()
  const result = screenerFilterSchema.safeParse(payload)

  if (!result.success) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of result.error.issues) {
      const field = issue.path[0]?.toString() ?? 'general'
      fieldErrors[field] = issue.message
    }
    errors.value = fieldErrors
    return
  }

  isLoading.value = true
  hasSearched.value = true
  try {
    const res = await stockApi.screenStocks(result.data)
    results.value = res.items
    total.value = res.total
  } catch (e) {
    console.warn('[Screener] search failed', e)
  } finally {
    isLoading.value = false
  }
}

function onReset(): void {
  Object.assign(filter, {
    priceMin: '', priceMax: '',
    changeMin: '', changeMax: '',
    volumeMin: '', foreignNetMin: '',
    trustNetMin: '', marginChangeMin: '',
    market: 'ALL', sector: '',
  })
  results.value = []
  total.value = 0
  hasSearched.value = false
  errors.value = {}
}

function goToStock(id: string): void {
  router.push({ name: 'stock-detail', params: { id } })
}

// ── CSV 匯出 ──
function exportCsv(): void {
  const headers = ['代號', '名稱', '市場', '收盤', '漲跌幅%', '成交量(張)', '外資淨買超']
  const rows = results.value.map(r => [
    r.stockId, r.stockName, r.market,
    r.close.toFixed(2),
    r.changePct?.toFixed(2) ?? '',
    r.volume,
    r.foreignNet ?? '',
  ])

  const csvContent = [headers, ...rows]
    .map(row => row.map(v => `"${v}"`).join(','))
    .join('\n')

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `選股結果_${new Date().toLocaleDateString('zh-TW').replace(/\//g, '')}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

function fmtAmt(v: number | null): string {
  if (v == null) return '—'
  const abs = Math.abs(v)
  const sign = v >= 0 ? '+' : '-'
  if (abs >= 1e8) return `${sign}${(abs / 1e8).toFixed(1)}億`
  return `${v >= 0 ? '+' : ''}${v.toLocaleString()}`
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-xl font-bold text-gray-900">選股篩選器</h1>
    </div>

    <!-- 篩選表單 -->
    <div class="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <div class="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <!-- 股價範圍 -->
        <div>
          <p class="mb-1.5 text-xs font-medium uppercase tracking-wide text-gray-400">股價範圍（元）</p>
          <div class="flex items-center gap-2">
            <AppInput v-model="filter.priceMin" placeholder="最低" type="number" :error="errors['priceMin']" />
            <span class="text-gray-300">~</span>
            <AppInput v-model="filter.priceMax" placeholder="最高" type="number" :error="errors['priceMax']" />
          </div>
        </div>

        <!-- 漲跌幅 -->
        <div>
          <p class="mb-1.5 text-xs font-medium uppercase tracking-wide text-gray-400">漲跌幅（%）</p>
          <div class="flex items-center gap-2">
            <AppInput v-model="filter.changeMin" placeholder="-10" type="number" :error="errors['changeMin']" />
            <span class="text-gray-300">~</span>
            <AppInput v-model="filter.changeMax" placeholder="+10" type="number" :error="errors['changeMax']" />
          </div>
        </div>

        <!-- 最小成交量 -->
        <AppInput
          v-model="filter.volumeMin"
          label="最小成交量（張）"
          placeholder="例：1000"
          type="number"
          :error="errors['volumeMin']"
        />

        <!-- 外資淨買超 -->
        <AppInput
          v-model="filter.foreignNetMin"
          label="外資淨買超下限（億）"
          placeholder="例：1"
          type="number"
          :error="errors['foreignNetMin']"
        />

        <!-- 投信淨買超 -->
        <AppInput
          v-model="filter.trustNetMin"
          label="投信淨買超下限（億）"
          placeholder="例：0.5"
          type="number"
          :error="errors['trustNetMin']"
        />

        <!-- 市場別 -->
        <AppSelect v-model="filter.market" :options="marketOptions" label="市場別" />
      </div>

      <!-- 按鈕列 -->
      <div class="flex items-center gap-3">
        <AppButton :loading="isLoading" type="button" @click="onSubmit">
          🔍 開始篩選
        </AppButton>
        <AppButton variant="ghost" type="button" @click="onReset">
          清除條件
        </AppButton>
      </div>
    </div>

    <!-- 結果 -->
    <div v-if="hasSearched" class="rounded-xl border border-gray-100 bg-white shadow-sm">
      <div class="flex items-center justify-between border-b border-gray-100 px-4 py-3">
        <span class="text-sm text-gray-500">
          找到 <strong class="text-gray-900">{{ total }}</strong> 支符合條件
          <span v-if="total >= 200" class="ml-1 text-xs text-amber-500">（顯示前 200 筆）</span>
        </span>
        <AppButton
          v-if="results.length > 0"
          variant="outline"
          size="sm"
          @click="exportCsv"
        >
          ↓ 匯出 CSV
        </AppButton>
      </div>
      <div class="p-2">
        <LoadingSkeleton v-if="isLoading" type="table" :rows="10" />
        <EmptyState
          v-else-if="results.length === 0"
          title="無符合條件的股票"
          description="請調整篩選條件後重新搜尋"
          icon="filter"
        />
        <DataTable
          v-else
          :columns="columns"
          :data="results"
          row-key="stockId"
          :on-row-click="(row) => goToStock(row.stockId)"
        >
          <template #cell-stockId="{ value }">
            <span class="font-mono text-sm font-semibold text-blue-600 cursor-pointer hover:underline">{{ value }}</span>
          </template>
          <template #cell-close="{ value }">
            <span class="font-mono text-sm">{{ (value as number).toFixed(2) }}</span>
          </template>
          <template #cell-changePct="{ value }">
            <ChangePercent :value="value as number | null" />
          </template>
          <template #cell-volume="{ value }">
            <span class="font-mono text-xs">{{ (value as number).toLocaleString() }}</span>
          </template>
          <template #cell-foreignNet="{ value }">
            <span
              v-if="value != null"
              :class="['font-mono text-xs', (value as number) >= 0 ? 'text-up' : 'text-down']"
            >{{ fmtAmt(value as number) }}</span>
            <span v-else class="text-gray-300">—</span>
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
| 空條件篩選 | 直接點擊篩選 | 回傳所有股票（≤200）|
| 股價篩選 | priceMin=500 | close 均 ≥ 500 |
| 跨欄位驗證 | priceMin=1000, priceMax=100 | 顯示「股價下限不能大於上限」|
| 漲跌幅篩選 | changeMin=1, changeMax=5 | changePct 在 1~5% 之間 |
| CSV 匯出 | 點擊匯出 | 下載含 BOM 的 UTF-8 CSV |
| 點擊股票 | 點擊任意行 | 導向 `/stocks/:id` |
| 清除條件 | 點擊清除 | 表單清空，結果消失 |
| 結果 ≥ 200 | 空條件 | 顯示「（顯示前 200 筆）」提示 |

---

## 注意事項
- `'\uFEFF'` BOM 字元確保 Excel 開啟 CSV 時中文不亂碼
- 外資淨買超欄位為 nullable（無法人資料的股票），顯示「—」
- Zod `.safeParse()` 不拋錯，用 `result.error.issues` 取得各欄位錯誤訊息
- `toNum()` 將空字串轉為 `undefined`，確保不傳送空篩選條件給 API


---
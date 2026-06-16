---
name: FC-08-admin-crawler-monitor
description: 建立 Admin 爬蟲監控頁面（views/CrawlerStatus/index.vue），顯示各爬蟲最後執行時間與狀態、最近 N 次執行紀錄表格、失敗率趨勢圖（ECharts）、手動觸發爬蟲按鈕、每 60 秒自動刷新。需在 FC-07 完成後執行。
---

# FC-08｜Admin 爬蟲監控頁

## 角色
前端工程師 C — 功能頁面 + Admin

## 輸入
- FC-07 完成（Admin 骨架、AdminLayout）
- FB-01 完成（useECharts）

## 輸出
- `apps/admin/src/views/CrawlerStatus/index.vue`

---

## 執行步驟

### Step 1｜views/CrawlerStatus/index.vue

```vue
<!-- apps/admin/src/views/CrawlerStatus/index.vue -->
<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import axios from 'axios'
import { useECharts } from '@taiwan-stock/charts'
import { STOCK_COLORS } from '@taiwan-stock/charts'
import type { ECOption } from '@taiwan-stock/charts'

interface CrawlerLog {
  id: number
  crawlerName: string
  runAt: string
  status: 'success' | 'failed' | 'partial'
  recordsCount: number | null
  errorMessage: string | null
  durationMs: number | null
}

interface CrawlerSummary {
  crawlerName: string
  lastRunAt: string | null
  lastStatus: 'success' | 'failed' | 'partial' | 'never'
  lastRecords: number | null
}

const logs = ref<CrawlerLog[]>([])
const summaries = ref<CrawlerSummary[]>([])
const isLoading = ref(false)
const triggerLoading = ref<string | null>(null)
const triggerResult = ref<{ crawler: string; success: boolean; message: string } | null>(null)

const { chartContainer, setOption, isReady } = useECharts()

let autoRefreshTimer: ReturnType<typeof setInterval> | null = null

// ── 已知爬蟲清單（用於顯示未執行的爬蟲）──
const KNOWN_CRAWLERS = [
  'MarketIndexCrawler', 'TWSEDailyQuoteCrawler', 'TPEXDailyQuoteCrawler',
  'InstitutionalCrawler', 'InstitutionalTPEXCrawler',
  'MarginTradingCrawler', 'MarginTradingTPEXCrawler', 'SectorCrawler',
  'MOPSNewsCrawler', 'CnyesNewsCrawler', 'YahooFinanceNewsCrawler',
  'MoneyDJNewsCrawler', 'TWSeAnnouncementCrawler',
]

async function fetchData(): Promise<void> {
  isLoading.value = true
  try {
    const { data } = await axios.get<CrawlerLog[]>('/api/admin/crawler-logs?limit=50')
    logs.value = data

    // 計算各爬蟲最後執行摘要
    const latestMap = new Map<string, CrawlerLog>()
    for (const log of data) {
      if (!latestMap.has(log.crawlerName)) {
        latestMap.set(log.crawlerName, log)
      }
    }

    summaries.value = KNOWN_CRAWLERS.map(name => {
      const latest = latestMap.get(name)
      return {
        crawlerName: name,
        lastRunAt: latest?.runAt ?? null,
        lastStatus: latest?.status ?? 'never',
        lastRecords: latest?.recordsCount ?? null,
      }
    })
  } catch {
    // API 不存在時，使用模擬資料
    summaries.value = KNOWN_CRAWLERS.map(name => ({
      crawlerName: name,
      lastRunAt: null,
      lastStatus: 'never' as const,
      lastRecords: null,
    }))
  } finally {
    isLoading.value = false
  }
}

async function triggerCrawler(crawlerName: string): Promise<void> {
  if (triggerLoading.value) return
  if (!confirm(`確定要手動執行 ${crawlerName}？`)) return

  triggerLoading.value = crawlerName
  triggerResult.value = null
  try {
    const { data } = await axios.post('/api/admin/trigger-crawler', { crawlerName })
    triggerResult.value = { crawler: crawlerName, success: true, message: `執行完成，寫入 ${data.count} 筆` }
    await fetchData()
  } catch {
    triggerResult.value = { crawler: crawlerName, success: false, message: '觸發失敗' }
  } finally {
    triggerLoading.value = null
  }
}

// ── 失敗率趨勢圖 ──
const failureChartOption = computed((): ECOption => {
  if (!logs.value.length) return {}

  // 最近 7 天每日失敗次數
  const last7Days: string[] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    last7Days.push(d.toISOString().split('T')[0]!)
  }

  const failureByDay = last7Days.map(date => {
    const dayLogs = logs.value.filter(l => l.runAt.startsWith(date))
    const failed = dayLogs.filter(l => l.status === 'failed').length
    return failed
  })

  return {
    backgroundColor: 'transparent',
    grid: { top: 16, right: 16, bottom: 32, left: 36 },
    xAxis: {
      type: 'category',
      data: last7Days.map(d => d.slice(5)),  // 只顯示 MM-DD
      axisLabel: { color: '#6B7280', fontSize: 11 },
      axisLine: { lineStyle: { color: '#374151' } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      axisLabel: { color: '#6B7280', fontSize: 11 },
      splitLine: { lineStyle: { color: '#1F2937', type: 'dashed' } },
    },
    series: [{
      type: 'bar',
      data: failureByDay.map(v => ({
        value: v,
        itemStyle: { color: v > 0 ? STOCK_COLORS.up : '#374151' },
      })),
      barMaxWidth: 24,
    }],
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#111827',
      borderColor: 'transparent',
      textStyle: { color: '#fff', fontSize: 12 },
      formatter: (p: unknown) => {
        const ps = p as { name: string; value: number }[]
        return `${ps[0]?.name}：<b>${ps[0]?.value} 次失敗</b>`
      },
    },
  }
})

watch([isReady, () => logs.value.length], ([ready]) => {
  if (ready) setOption(failureChartOption.value, true)
})

onMounted(() => {
  fetchData()
  autoRefreshTimer = setInterval(fetchData, 60_000) // 每 60 秒刷新
})

onUnmounted(() => {
  if (autoRefreshTimer) clearInterval(autoRefreshTimer)
})

function statusColor(status: string): string {
  return { success: 'text-green-400', failed: 'text-red-400', partial: 'text-yellow-400', never: 'text-gray-600' }[status] ?? 'text-gray-500'
}

function statusLabel(status: string): string {
  return { success: '✓ 成功', failed: '✗ 失敗', partial: '△ 部分', never: '— 未執行' }[status] ?? '?'
}

function relativeTime(dateStr: string | null): string {
  if (!dateStr) return '從未執行'
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return '剛剛'
  if (mins < 60) return `${mins} 分鐘前`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} 小時前`
  return `${Math.floor(hours / 24)} 天前`
}
</script>

<template>
  <div class="space-y-6">
    <!-- 觸發結果提示 -->
    <div
      v-if="triggerResult"
      :class="['rounded-lg p-3 text-sm', triggerResult.success ? 'bg-green-900/30 text-green-400' : 'bg-red-900/30 text-red-400']"
    >
      [{{ triggerResult.crawler }}] {{ triggerResult.message }}
      <button class="ml-3 text-xs opacity-60 hover:opacity-100" @click="triggerResult = null">✕</button>
    </div>

    <!-- 各爬蟲最後狀態 -->
    <section>
      <h2 class="mb-3 text-xs font-bold uppercase tracking-wide text-gray-500">爬蟲狀態</h2>
      <div class="rounded-xl border border-white/10 bg-gray-900 overflow-hidden">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-white/10">
              <th class="px-4 py-2.5 text-left text-xs text-gray-500">爬蟲名稱</th>
              <th class="px-4 py-2.5 text-left text-xs text-gray-500">最後執行</th>
              <th class="px-4 py-2.5 text-center text-xs text-gray-500">狀態</th>
              <th class="px-4 py-2.5 text-right text-xs text-gray-500">筆數</th>
              <th class="px-4 py-2.5 text-center text-xs text-gray-500">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="s in summaries"
              :key="s.crawlerName"
              class="border-b border-white/5"
            >
              <td class="px-4 py-2.5 font-mono text-xs text-gray-200">{{ s.crawlerName }}</td>
              <td class="px-4 py-2.5 text-xs text-gray-400">{{ relativeTime(s.lastRunAt) }}</td>
              <td class="px-4 py-2.5 text-center">
                <span :class="['font-mono text-xs font-semibold', statusColor(s.lastStatus)]">
                  {{ statusLabel(s.lastStatus) }}
                </span>
              </td>
              <td class="px-4 py-2.5 text-right font-mono text-xs text-gray-400">
                {{ s.lastRecords?.toLocaleString() ?? '—' }}
              </td>
              <td class="px-4 py-2.5 text-center">
                <button
                  :disabled="!!triggerLoading"
                  class="rounded px-2 py-1 text-xs font-medium text-gray-400 hover:bg-white/10 hover:text-white disabled:opacity-30"
                  @click="triggerCrawler(s.crawlerName)"
                >
                  {{ triggerLoading === s.crawlerName ? '執行中…' : '▶ 觸發' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- 失敗率趨勢圖 -->
    <section>
      <h2 class="mb-3 text-xs font-bold uppercase tracking-wide text-gray-500">近 7 日失敗次數</h2>
      <div class="rounded-xl border border-white/10 bg-gray-900 p-4">
        <div ref="chartContainer" style="height: 160px" class="w-full" />
      </div>
    </section>

    <!-- 最近 50 筆執行紀錄 -->
    <section>
      <div class="mb-3 flex items-center justify-between">
        <h2 class="text-xs font-bold uppercase tracking-wide text-gray-500">最近執行紀錄</h2>
        <button
          class="text-xs text-gray-500 hover:text-white"
          @click="fetchData"
        >↻ 刷新</button>
      </div>
      <div class="rounded-xl border border-white/10 bg-gray-900 overflow-hidden">
        <table class="w-full text-xs">
          <thead>
            <tr class="border-b border-white/10">
              <th class="px-4 py-2 text-left text-gray-500">爬蟲</th>
              <th class="px-4 py-2 text-left text-gray-500">執行時間</th>
              <th class="px-4 py-2 text-center text-gray-500">狀態</th>
              <th class="px-4 py-2 text-right text-gray-500">筆數</th>
              <th class="px-4 py-2 text-right text-gray-500">耗時</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="log in logs" :key="log.id" class="border-b border-white/5 hover:bg-white/5">
              <td class="px-4 py-2 font-mono text-gray-300">{{ log.crawlerName }}</td>
              <td class="px-4 py-2 font-mono text-gray-400">
                {{ new Date(log.runAt).toLocaleString('zh-TW') }}
              </td>
              <td class="px-4 py-2 text-center">
                <span :class="['font-semibold', statusColor(log.status)]">
                  {{ statusLabel(log.status) }}
                </span>
              </td>
              <td class="px-4 py-2 text-right font-mono text-gray-300">
                {{ log.recordsCount?.toLocaleString() ?? '—' }}
              </td>
              <td class="px-4 py-2 text-right font-mono text-gray-400">
                {{ log.durationMs ? `${(log.durationMs / 1000).toFixed(1)}s` : '—' }}
              </td>
            </tr>
            <tr v-if="!logs.length">
              <td colspan="5" class="py-8 text-center text-gray-600">無執行紀錄</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
```

---

## 驗收檢查

| 項目 | 測試案例 | 預期結果 |
|------|---------|---------|
| 爬蟲狀態列表 | 有 log 資料 | 顯示最後執行時間、狀態、筆數 |
| 未執行爬蟲 | 從未執行的爬蟲 | 顯示「— 未執行」|
| 手動觸發 | 點擊「▶ 觸發」| confirm dialog，確認後執行 |
| 觸發結果 | 執行完成 | 頂部顯示成功/失敗訊息 |
| 失敗率圖 | 有失敗紀錄 | 紅色柱狀圖 |
| 自動刷新 | 等待 60 秒 | 資料自動更新 |
| 手動刷新 | 點擊「↻ 刷新」| 立即重新載入 |

---

## 注意事項
- 失敗率圖的柱狀：有失敗顯示紅色，無失敗顯示暗灰色（不引起誤解）
- `onUnmounted` 清除 `setInterval` 避免記憶體洩漏
- 手動觸發使用 `confirm()` 瀏覽器原生對話框防止誤觸
- 若後端無 admin API，所有資料靜默為空陣列（不 crash）


---
<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import axios from 'axios'
import { useECharts, STOCK_COLORS } from '@taiwan-stock/charts'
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

interface PaginatedCrawlerLogs {
  items: CrawlerLog[]
  total: number
  page: number
  pageSize: number
}

const summaryLogs = ref<CrawlerLog[]>([])
const summaries = ref<CrawlerSummary[]>([])
const isLoading = ref(false)
const triggerLoading = ref<string | null>(null)
const triggerResult = ref<{ crawler: string; success: boolean; message: string } | null>(null)

const logs = ref<CrawlerLog[]>([])
const logTotal = ref(0)
const logPage = ref(1)
const logPageSize = 20
const filterCrawler = ref('')
const filterStatus = ref('')
const filterFrom = ref('')
const filterTo = ref('')
const isLogsLoading = ref(false)

const logTotalPages = computed(() => Math.max(1, Math.ceil(logTotal.value / logPageSize)))

const { chartContainer, setOption, isReady } = useECharts()

let autoRefreshTimer: ReturnType<typeof setInterval> | null = null

const KNOWN_CRAWLERS = [
  'MarketIndexCrawler', 'TWSEDailyQuoteCrawler', 'TPEXDailyQuoteCrawler',
  'InstitutionalCrawler', 'InstitutionalTPEXCrawler',
  'MarginTradingCrawler', 'MarginTradingTPEXCrawler', 'SectorCrawler',
  'MOPSNewsCrawler', 'CnyesNewsCrawler', 'YahooFinanceNewsCrawler',
  'MoneyDJNewsCrawler', 'TWSeAnnouncementCrawler',
]

async function fetchSummaries(): Promise<void> {
  isLoading.value = true
  try {
    const { data } = await axios.get<PaginatedCrawlerLogs>('/api/admin/crawler-logs', {
      params: { pageSize: 100, page: 1 },
    })
    summaryLogs.value = data.items

    const latestMap = new Map<string, CrawlerLog>()
    for (const log of data.items) {
      if (!latestMap.has(log.crawlerName)) {
        latestMap.set(log.crawlerName, log)
      }
    }

    summaries.value = KNOWN_CRAWLERS.map(name => {
      const latest = latestMap.get(name)
      return {
        crawlerName: name,
        lastRunAt: latest?.runAt ?? null,
        lastStatus: (latest?.status ?? 'never') as CrawlerSummary['lastStatus'],
        lastRecords: latest?.recordsCount ?? null,
      }
    })
  } catch {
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

async function fetchLogs(): Promise<void> {
  isLogsLoading.value = true
  try {
    const { data } = await axios.get<PaginatedCrawlerLogs>('/api/admin/crawler-logs', {
      params: {
        page: logPage.value,
        pageSize: logPageSize,
        crawlerName: filterCrawler.value || undefined,
        status: filterStatus.value || undefined,
        from: filterFrom.value ? `${filterFrom.value}T00:00:00` : undefined,
        to: filterTo.value ? `${filterTo.value}T23:59:59` : undefined,
      },
    })
    logs.value = data.items
    logTotal.value = data.total
  } catch {
    logs.value = []
    logTotal.value = 0
  } finally {
    isLogsLoading.value = false
  }
}

async function fetchData(): Promise<void> {
  await Promise.all([fetchSummaries(), fetchLogs()])
}

function applyFilters(): void {
  logPage.value = 1
  void fetchLogs()
}

function resetFilters(): void {
  filterCrawler.value = ''
  filterStatus.value = ''
  filterFrom.value = ''
  filterTo.value = ''
  logPage.value = 1
  void fetchLogs()
}

function goToPage(page: number): void {
  if (page < 1 || page > logTotalPages.value) return
  logPage.value = page
  void fetchLogs()
}

async function triggerCrawler(crawlerName: string): Promise<void> {
  if (triggerLoading.value) return
  if (!confirm(`確定要手動執行 ${crawlerName}？`)) return

  triggerLoading.value = crawlerName
  triggerResult.value = null
  try {
    const { data } = await axios.post<{ count: number }>('/api/admin/trigger-crawler', { crawlerName })
    triggerResult.value = { crawler: crawlerName, success: true, message: `執行完成，寫入 ${data.count} 筆` }
    await fetchData()
  } catch {
    triggerResult.value = { crawler: crawlerName, success: false, message: '觸發失敗' }
  } finally {
    triggerLoading.value = null
  }
}

const failureChartOption = computed((): ECOption => {
  if (!summaryLogs.value.length) return {}

  const last7Days: string[] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    last7Days.push(d.toISOString().split('T')[0]!)
  }

  const failureByDay = last7Days.map(date => {
    const dayLogs = summaryLogs.value.filter(l => l.runAt.startsWith(date))
    return dayLogs.filter(l => l.status === 'failed').length
  })

  return {
    backgroundColor: 'transparent',
    grid: { top: 16, right: 16, bottom: 32, left: 36 },
    xAxis: {
      type: 'category',
      data: last7Days.map(d => d.slice(5)),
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

watch([isReady, () => summaryLogs.value.length], ([ready]) => {
  if (ready) setOption(failureChartOption.value, true)
})

onMounted(() => {
  void fetchData()
  autoRefreshTimer = setInterval(() => { void fetchData() }, 60_000)
})

onUnmounted(() => {
  if (autoRefreshTimer) clearInterval(autoRefreshTimer)
})

function statusColor(status: string): string {
  return ({ success: 'text-green-400', failed: 'text-red-400', partial: 'text-yellow-400', never: 'text-gray-600' } as Record<string, string>)[status] ?? 'text-gray-500'
}

function statusLabel(status: string): string {
  return ({ success: '✓ 成功', failed: '✗ 失敗', partial: '△ 部分', never: '— 未執行' } as Record<string, string>)[status] ?? '?'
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
    <div
      v-if="triggerResult"
      :class="['rounded-lg p-3 text-sm', triggerResult.success ? 'bg-green-900/30 text-green-400' : 'bg-red-900/30 text-red-400']"
    >
      [{{ triggerResult.crawler }}] {{ triggerResult.message }}
      <button
        class="ml-3 text-xs opacity-60 hover:opacity-100"
        @click="triggerResult = null"
      >
        ✕
      </button>
    </div>

    <section>
      <h2 class="mb-3 text-xs font-bold uppercase tracking-wide text-gray-500">
        爬蟲狀態
      </h2>
      <div class="rounded-xl border border-white/10 bg-gray-900 overflow-hidden">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-white/10">
              <th class="px-4 py-2.5 text-left text-xs text-gray-500">
                爬蟲名稱
              </th>
              <th class="px-4 py-2.5 text-left text-xs text-gray-500">
                最後執行
              </th>
              <th class="px-4 py-2.5 text-center text-xs text-gray-500">
                狀態
              </th>
              <th class="px-4 py-2.5 text-right text-xs text-gray-500">
                筆數
              </th>
              <th class="px-4 py-2.5 text-center text-xs text-gray-500">
                操作
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="s in summaries"
              :key="s.crawlerName"
              class="border-b border-white/5"
            >
              <td class="px-4 py-2.5 font-mono text-xs text-gray-200">
                {{ s.crawlerName }}
              </td>
              <td class="px-4 py-2.5 text-xs text-gray-400">
                {{ relativeTime(s.lastRunAt) }}
              </td>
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

    <section>
      <h2 class="mb-3 text-xs font-bold uppercase tracking-wide text-gray-500">
        近 7 日失敗次數
      </h2>
      <div class="rounded-xl border border-white/10 bg-gray-900 p-4">
        <div
          ref="chartContainer"
          style="height: 160px"
          class="w-full"
        />
      </div>
    </section>

    <section>
      <div class="mb-3 flex items-center justify-between">
        <h2 class="text-xs font-bold uppercase tracking-wide text-gray-500">
          執行記錄查詢
        </h2>
        <button
          class="text-xs text-gray-500 hover:text-white"
          @click="void fetchLogs()"
        >
          ↻ 刷新
        </button>
      </div>

      <div class="mb-3 flex flex-wrap items-end gap-3 rounded-xl border border-white/10 bg-gray-900 p-3">
        <div class="flex flex-col gap-1">
          <label class="text-[10px] text-gray-500">爬蟲</label>
          <select
            v-model="filterCrawler"
            class="rounded border border-white/10 bg-gray-800 px-2 py-1.5 text-xs text-gray-200"
          >
            <option value="">
              全部
            </option>
            <option
              v-for="name in KNOWN_CRAWLERS"
              :key="name"
              :value="name"
            >
              {{ name }}
            </option>
          </select>
        </div>

        <div class="flex flex-col gap-1">
          <label class="text-[10px] text-gray-500">狀態</label>
          <select
            v-model="filterStatus"
            class="rounded border border-white/10 bg-gray-800 px-2 py-1.5 text-xs text-gray-200"
          >
            <option value="">
              全部
            </option>
            <option value="success">
              成功
            </option>
            <option value="failed">
              失敗
            </option>
            <option value="partial">
              部分
            </option>
          </select>
        </div>

        <div class="flex flex-col gap-1">
          <label class="text-[10px] text-gray-500">起始日期</label>
          <input
            v-model="filterFrom"
            type="date"
            class="rounded border border-white/10 bg-gray-800 px-2 py-1.5 text-xs text-gray-200"
          >
        </div>

        <div class="flex flex-col gap-1">
          <label class="text-[10px] text-gray-500">結束日期</label>
          <input
            v-model="filterTo"
            type="date"
            class="rounded border border-white/10 bg-gray-800 px-2 py-1.5 text-xs text-gray-200"
          >
        </div>

        <button
          class="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
          @click="applyFilters"
        >
          查詢
        </button>
        <button
          class="rounded border border-white/10 px-3 py-1.5 text-xs text-gray-400 hover:bg-white/10"
          @click="resetFilters"
        >
          清除篩選
        </button>

        <span class="ml-auto text-xs text-gray-500">
          共 {{ logTotal.toLocaleString() }} 筆
        </span>
      </div>

      <div class="rounded-xl border border-white/10 bg-gray-900 overflow-hidden">
        <table class="w-full text-xs">
          <thead>
            <tr class="border-b border-white/10">
              <th class="px-4 py-2 text-left text-gray-500">
                爬蟲
              </th>
              <th class="px-4 py-2 text-left text-gray-500">
                執行時間
              </th>
              <th class="px-4 py-2 text-center text-gray-500">
                狀態
              </th>
              <th class="px-4 py-2 text-right text-gray-500">
                筆數
              </th>
              <th class="px-4 py-2 text-right text-gray-500">
                耗時
              </th>
            </tr>
          </thead>
          <tbody>
            <template
              v-for="log in logs"
              :key="log.id"
            >
              <tr class="border-b border-white/5 hover:bg-white/5">
                <td class="px-4 py-2 font-mono text-gray-300">
                  {{ log.crawlerName }}
                </td>
                <td class="px-4 py-2 font-mono text-gray-400">
                  {{ new Date(log.runAt).toLocaleString('zh-TW') }}
                </td>
                <td class="px-4 py-2 text-center">
                  <span :class="['font-semibold', statusColor(log.status)]">{{ statusLabel(log.status) }}</span>
                </td>
                <td class="px-4 py-2 text-right font-mono text-gray-300">
                  {{ log.recordsCount?.toLocaleString() ?? '—' }}
                </td>
                <td class="px-4 py-2 text-right font-mono text-gray-400">
                  {{ log.durationMs ? `${(log.durationMs / 1000).toFixed(1)}s` : '—' }}
                </td>
              </tr>
              <tr
                v-if="log.errorMessage"
                class="border-b border-white/5 bg-red-950/30"
              >
                <td
                  colspan="5"
                  class="px-4 py-1.5 font-mono text-[11px] text-red-400"
                >
                  ⚠ {{ log.errorMessage }}
                </td>
              </tr>
            </template>
            <tr v-if="!isLogsLoading && !logs.length">
              <td
                colspan="5"
                class="py-8 text-center text-gray-600"
              >
                無執行紀錄
              </td>
            </tr>
            <tr v-if="isLogsLoading">
              <td
                colspan="5"
                class="py-8 text-center text-gray-600"
              >
                載入中…
              </td>
            </tr>
          </tbody>
        </table>

        <div class="flex items-center justify-between border-t border-white/10 px-4 py-2 text-xs text-gray-500">
          <span>第 {{ logPage }} / {{ logTotalPages }} 頁</span>
          <div class="flex gap-1">
            <button
              class="rounded px-2 py-1 hover:bg-white/10 hover:text-white disabled:opacity-30"
              :disabled="logPage <= 1"
              @click="goToPage(1)"
            >
              «
            </button>
            <button
              class="rounded px-2 py-1 hover:bg-white/10 hover:text-white disabled:opacity-30"
              :disabled="logPage <= 1"
              @click="goToPage(logPage - 1)"
            >
              ‹ 上一頁
            </button>
            <button
              class="rounded px-2 py-1 hover:bg-white/10 hover:text-white disabled:opacity-30"
              :disabled="logPage >= logTotalPages"
              @click="goToPage(logPage + 1)"
            >
              下一頁 ›
            </button>
            <button
              class="rounded px-2 py-1 hover:bg-white/10 hover:text-white disabled:opacity-30"
              :disabled="logPage >= logTotalPages"
              @click="goToPage(logTotalPages)"
            >
              »
            </button>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

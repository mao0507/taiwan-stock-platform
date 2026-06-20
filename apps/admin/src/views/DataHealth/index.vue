<script setup lang="ts">
import { ref, onMounted } from 'vue'
import axios from 'axios'
import { useStaggerIn } from '@taiwan-stock/ui'

const rootEl = ref<HTMLElement>()
useStaggerIn(rootEl, '.card')

interface TableHealth {
  tableName: string
  label: string
  latestDate: string | null
  expectedDate: string
  isHealthy: boolean
  missingDays: number
}

const tableHealth = ref<TableHealth[]>([])
const missingDays = ref<string[]>([])
const isLoading = ref(false)

const TABLE_CONFIG = [
  { tableName: 'daily_quotes', label: '每日行情' },
  { tableName: 'market_index', label: '大盤指數' },
  { tableName: 'institutional_trading', label: '三大法人' },
  { tableName: 'margin_trading', label: '融資融券' },
  { tableName: 'sector_performance', label: '類股指數' },
  { tableName: 'news', label: '新聞資料' },
]

async function fetchHealth(): Promise<void> {
  isLoading.value = true
  try {
    const { data } = await axios.get<{
      tables: TableHealth[]
      missingTradingDays: string[]
    }>('/api/admin/data-health')
    tableHealth.value = data.tables
    missingDays.value = data.missingTradingDays
  } catch {
    const today = new Date().toISOString().split('T')[0]!
    tableHealth.value = TABLE_CONFIG.map(t => ({
      ...t,
      latestDate: null,
      expectedDate: today,
      isHealthy: false,
      missingDays: 0,
    }))
    missingDays.value = []
  } finally {
    isLoading.value = false
  }
}

onMounted(() => { void fetchHealth() })

function daysBehind(latest: string | null, expected: string): number {
  if (!latest) return 999
  const diff = new Date(expected).getTime() - new Date(latest).getTime()
  return Math.floor(diff / 86_400_000)
}
</script>

<template>
  <div
    ref="rootEl"
    class="space-y-6"
  >
    <div class="flex justify-end">
      <button
        class="btn-ghost text-xs"
        @click="void fetchHealth()"
      >
        <svg
          class="h-3.5 w-3.5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        ><path d="M23 4v6h-6M1 20v-6h6" /><path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15" /></svg>
        重新檢查
      </button>
    </div>

    <section>
      <h2 class="mb-3 font-display text-xs font-bold uppercase tracking-wide text-gray-500">
        資料表健康狀態
      </h2>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div
          v-for="t in tableHealth"
          :key="t.tableName"
          :class="[
            'card',
            t.isHealthy ? 'border-down/30 bg-down/[0.04]' : 'border-up/30 bg-up/[0.04]',
          ]"
        >
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-white">{{ t.label }}</span>
            <span :class="['h-2.5 w-2.5 rounded-full', t.isHealthy ? 'bg-down' : 'bg-up']" />
          </div>
          <div class="mt-2">
            <div class="font-mono text-xs text-gray-400">
              最新：<span :class="t.isHealthy ? 'text-down' : 'text-up'">
                {{ t.latestDate ?? '無資料' }}
              </span>
            </div>
            <div
              v-if="!t.isHealthy && t.latestDate"
              class="mt-0.5 font-mono text-xs text-up"
            >
              落後 {{ daysBehind(t.latestDate, t.expectedDate) }} 天
            </div>
          </div>
        </div>
      </div>
    </section>

    <section>
      <h2 class="mb-3 font-display text-xs font-bold uppercase tracking-wide text-gray-500">
        缺漏交易日
        <span
          v-if="missingDays.length"
          class="badge-error ml-2"
        >
          {{ missingDays.length }} 天
        </span>
      </h2>
      <div class="card">
        <div
          v-if="isLoading"
          class="text-sm text-gray-500"
        >
          檢查中…
        </div>
        <div
          v-else-if="missingDays.length === 0"
          class="text-sm text-down"
        >
          近 30 個交易日資料完整
        </div>
        <div
          v-else
          class="space-y-1"
        >
          <p class="mb-2 text-xs text-gray-500">
            以下交易日缺少 daily_quotes 資料：
          </p>
          <div class="flex flex-wrap gap-2">
            <span
              v-for="d in missingDays"
              :key="d"
              class="badge-error font-mono"
            >{{ d }}</span>
          </div>
          <p class="mt-3 text-xs text-gray-500">
            可使用補爬指令：<code class="rounded bg-white/5 px-1.5 py-0.5 font-mono text-gray-300">
              uv run python scripts/backfill.py --crawler twse_daily --date YYYY-MM-DD
            </code>
          </p>
        </div>
      </div>
    </section>
  </div>
</template>

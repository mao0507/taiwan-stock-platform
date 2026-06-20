<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useMarketStore } from '@/stores/market.store'
import { IndexLineChart, HeatmapChart } from '@taiwan-stock/charts'
import { NewsFeed, LoadingSkeleton, useStaggerIn, useCountUp } from '@taiwan-stock/ui'

type Period = '1M' | '3M' | '6M' | '1Y'

const marketStore = useMarketStore()
const { overview, heatmapData, historyData, isLoading } = storeToRefs(marketStore)

const rootEl = ref<HTMLElement>()
useStaggerIn(rootEl, '.card')

const period = ref<Period>('3M')

const taiexCloseDisplay = useCountUp(computed(() => overview.value?.taiexClose ?? 0), 2)
const totalValueDisplay = useCountUp(computed(() => overview.value?.totalValue ?? 0))
const upCountDisplay = useCountUp(computed(() => overview.value?.upCount ?? 0))
const downCountDisplay = useCountUp(computed(() => overview.value?.downCount ?? 0))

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

const upDownStats = computed(() => {
  if (!overview.value) return null
  const o = overview.value
  const total = o.upCount + o.downCount + o.flatCount
  if (total === 0) return null
  return {
    upPct: (o.upCount / total) * 100,
    downPct: (o.downCount / total) * 100,
    flatPct: (o.flatCount / total) * 100,
  }
})

function fmtPct(v: number): string {
  return `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`
}

function fmtValue(v: number): string {
  if (v >= 1e12) return `${(v / 1e12).toFixed(2)} 兆`
  if (v >= 1e8) return `${(v / 1e8).toFixed(0)} 億`
  return v.toLocaleString()
}
</script>

<template>
  <div
    ref="rootEl"
    class="space-y-6"
  >
    <div class="flex items-center justify-between">
      <h1 class="font-display text-xl font-bold tracking-tight text-gray-900">
        大盤總覽
      </h1>
      <span class="text-xs text-gray-400">每日 14:35 更新</span>
    </div>

    <!-- 指數統計卡片 -->
    <div v-if="isLoading && !overview">
      <LoadingSkeleton type="card" />
    </div>
    <div
      v-else-if="overview"
      class="grid grid-cols-2 gap-3 sm:grid-cols-4"
    >
      <div class="col-span-2 card sm:col-span-1">
        <div class="text-xs font-medium uppercase tracking-wide text-gray-400">
          加權指數
        </div>
        <div class="mt-1 font-mono text-2xl font-bold text-gray-900">
          {{ taiexCloseDisplay.toLocaleString() }}
        </div>
        <div
          class="mt-0.5 text-sm font-semibold"
          :class="overview.taiexChange >= 0 ? 'text-up' : 'text-down'"
        >
          {{ overview.taiexChange >= 0 ? '+' : '' }}{{ overview.taiexChange.toFixed(2) }}
          ({{ fmtPct(overview.taiexChangePct) }})
        </div>
      </div>

      <div class="card">
        <div class="text-xs font-medium uppercase tracking-wide text-gray-400">
          成交值
        </div>
        <div class="mt-1 font-mono text-xl font-bold text-gray-900">
          {{ fmtValue(totalValueDisplay) }}
        </div>
      </div>

      <div class="card">
        <div class="text-xs font-medium uppercase tracking-wide text-gray-400">
          上漲
        </div>
        <div class="mt-1 font-mono text-xl font-bold text-up">
          {{ upCountDisplay.toLocaleString() }}
        </div>
        <div class="mt-0.5 text-xs text-gray-400">
          漲停 {{ overview.limitUpCount }}
        </div>
      </div>

      <div class="card">
        <div class="text-xs font-medium uppercase tracking-wide text-gray-400">
          下跌
        </div>
        <div class="mt-1 font-mono text-xl font-bold text-down">
          {{ downCountDisplay.toLocaleString() }}
        </div>
        <div class="mt-0.5 text-xs text-gray-400">
          跌停 {{ overview.limitDownCount }}
        </div>
      </div>
    </div>

    <!-- 漲跌家數視覺化長條 -->
    <div
      v-if="upDownStats"
      class="card"
    >
      <div class="mb-2 flex items-center justify-between text-xs text-gray-500">
        <span class="font-semibold text-up">▲ {{ overview?.upCount }}</span>
        <span class="text-gray-400">平盤 {{ overview?.flatCount }}</span>
        <span class="font-semibold text-down">▼ {{ overview?.downCount }}</span>
      </div>
      <div class="flex h-3 w-full overflow-hidden rounded-full">
        <div
          :style="{ width: `${upDownStats.upPct}%` }"
          class="bg-up transition-[width] duration-700 ease-out"
        />
        <div
          :style="{ width: `${upDownStats.flatPct}%` }"
          class="bg-gray-200"
        />
        <div
          :style="{ width: `${upDownStats.downPct}%` }"
          class="bg-down"
        />
      </div>
    </div>

    <!-- 主要內容：走勢圖 + 側欄新聞 -->
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <!-- 左側：走勢圖 + 熱力圖 -->
      <div class="space-y-6 lg:col-span-2">
        <div class="card">
          <h2 class="mb-3 font-display text-sm font-semibold text-gray-700">
            加權指數走勢
          </h2>
          <LoadingSkeleton
            v-if="isLoading && !historyData.length"
            type="chart"
          />
          <IndexLineChart
            v-else
            :data="historyData"
            :period="period"
            :height="240"
            @period-change="onPeriodChange"
          />
        </div>

        <div class="card">
          <h2 class="mb-3 font-display text-sm font-semibold text-gray-700">
            類股漲跌熱力圖
          </h2>
          <LoadingSkeleton
            v-if="isLoading && !heatmapData.length"
            type="chart"
          />
          <HeatmapChart
            v-else
            :data="heatmapData"
            :height="220"
          />
        </div>
      </div>

      <!-- 右側：最新市場新聞 -->
      <div class="card p-0">
        <div class="border-b border-gray-100 px-4 py-3">
          <h2 class="font-display text-sm font-semibold text-gray-700">
            市場最新消息
          </h2>
        </div>
        <div class="max-h-[520px] overflow-y-auto">
          <NewsFeed />
        </div>
      </div>
    </div>
  </div>
</template>

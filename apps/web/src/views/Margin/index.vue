<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { stockApi } from '@taiwan-stock/api-client'
import type { MarginRankingItem, HighRatioItem, Market } from '@taiwan-stock/types'
import {
  DataTable, AppSelect, LoadingSkeleton, EmptyState, useStaggerIn,
} from '@taiwan-stock/ui'

const rootEl = ref<HTMLElement>()
useStaggerIn(rootEl, '.card')

const rankingData = ref<MarginRankingItem[]>([])
const rankingLoading = ref(false)
const rankingOrder = ref<'increase' | 'decrease'>('increase')
const market = ref<Market>('ALL')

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

const rankingColumns = [
  { key: 'rank', label: '#', width: 'w-8' },
  { key: 'stockId', label: '代號', align: 'left' as const },
  { key: 'stockName', label: '名稱', align: 'left' as const },
  { key: 'marginBalance', label: '融資餘額(張)', align: 'right' as const, sortable: true },
  { key: 'marginChange', label: '增減(張)', align: 'right' as const, sortable: true },
  { key: 'marginChangeRate', label: '增減率', align: 'right' as const, sortable: true },
  { key: 'latestClose', label: '收盤', align: 'right' as const },
]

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

onMounted(() => { void loadRanking(); void loadHighRatio() })
watch([market, rankingOrder], () => { void loadRanking() })
watch([market, ratioThreshold], () => { void loadHighRatio() })

function goToStock(id: string): void {
  void router.push({ name: 'stock-detail', params: { id } })
}

function fmtChange(v: number): string {
  return `${v >= 0 ? '+' : ''}${v.toLocaleString()}`
}
</script>

<template>
  <div
    ref="rootEl"
    class="space-y-6"
  >
    <div class="flex items-center justify-between">
      <h1 class="font-display text-xl font-bold tracking-tight text-gray-900">
        融資融券
      </h1>
    </div>

    <div class="flex flex-wrap items-center gap-3 card">
      <AppSelect
        v-model="market"
        :options="marketOptions"
        class="w-36"
      />
    </div>

    <!-- 融資增減排行 -->
    <div class="card p-0">
      <div class="flex items-center justify-between border-b border-gray-100 px-4 py-3">
        <h2 class="font-display text-sm font-semibold text-gray-700">
          融資增減排行（前 30）
        </h2>
        <div class="flex rounded-lg border border-gray-200 overflow-hidden">
          <button
            :class="['px-3 py-1.5 text-xs font-medium', rankingOrder === 'increase' ? 'bg-up text-white' : 'bg-white text-gray-500']"
            @click="rankingOrder = 'increase'"
          >
            增加最多
          </button>
          <button
            :class="['px-3 py-1.5 text-xs font-medium', rankingOrder === 'decrease' ? 'bg-down text-white' : 'bg-white text-gray-500']"
            @click="rankingOrder = 'decrease'"
          >
            減少最多
          </button>
        </div>
      </div>
      <div class="p-2">
        <LoadingSkeleton
          v-if="rankingLoading"
          type="table"
          :rows="10"
        />
        <DataTable
          v-else
          :columns="rankingColumns"
          :data="addRank(rankingData)"
          row-key="stockId"
          empty-text="目前無融資資料"
          :on-row-click="(row) => goToStock(String(row['stockId']))"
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
    <div class="card p-0">
      <div class="flex items-center justify-between border-b border-gray-100 px-4 py-3">
        <h2 class="font-display text-sm font-semibold text-gray-700">
          高券資比篩選
        </h2>
        <div class="flex items-center gap-2">
          <span class="text-xs text-gray-500">券資比下限</span>
          <AppSelect
            v-model="ratioThreshold"
            :options="thresholdOptions"
            class="w-24"
          />
          <span class="text-xs text-gray-400">共 <strong class="text-gray-700">{{ highRatioData.length }}</strong> 支</span>
        </div>
      </div>
      <div class="p-2">
        <LoadingSkeleton
          v-if="highRatioLoading"
          type="table"
          :rows="8"
        />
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
          :on-row-click="(row) => goToStock(String(row['stockId']))"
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
            <span
              class="font-mono text-xs font-semibold"
              :class="(value as number) >= 50 ? 'text-up' : (value as number) >= 30 ? 'text-amber-500' : 'text-gray-700'"
            >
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

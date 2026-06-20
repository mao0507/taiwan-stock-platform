<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { stockApi } from '@taiwan-stock/api-client'
import type { InstitutionalRankingItem, ContinuousItem, Market } from '@taiwan-stock/types'
import {
  DataTable, TrendBadge, AppSelect, LoadingSkeleton, EmptyState, useStaggerIn,
} from '@taiwan-stock/ui'

const rootEl = ref<HTMLElement>()
useStaggerIn(rootEl, '.card')

type InstType = 'foreign' | 'trust' | 'dealer' | 'total'
type OrderType = 'buy' | 'sell'

const rankingData = ref<InstitutionalRankingItem[]>([])
const rankingLoading = ref(false)
const market = ref<Market>('ALL')
const instType = ref<InstType>('total')
const orderType = ref<OrderType>('buy')

const continuousData = ref<ContinuousItem[]>([])
const continuousLoading = ref(false)
const continuousDays = ref(3)
const continuousDirection = ref<'buy' | 'sell'>('buy')
const continuousType = ref<InstType>('total')

const router = useRouter()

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

onMounted(() => { void loadRanking(); void loadContinuous() })

watch([market, instType, orderType], () => { void loadRanking() })
watch([continuousDays, continuousDirection, continuousType, market], () => { void loadContinuous() })

function goToStock(id: string): void {
  void router.push({ name: 'stock-detail', params: { id } })
}
</script>

<template>
  <div
    ref="rootEl"
    class="space-y-6"
  >
    <div class="flex items-center justify-between">
      <h1 class="font-display text-xl font-bold tracking-tight text-gray-900">
        法人動向
      </h1>
    </div>

    <!-- 篩選列 -->
    <div class="flex flex-wrap items-center gap-3 card">
      <AppSelect
        v-model="market"
        :options="marketOptions"
        class="w-36"
      />
      <AppSelect
        v-model="instType"
        :options="instTypeOptions"
        class="w-36"
      />
      <div class="flex rounded-lg border border-gray-200 overflow-hidden">
        <button
          :class="['px-4 py-2 text-sm font-medium', orderType === 'buy' ? 'bg-up text-white' : 'bg-white text-gray-500 hover:bg-gray-50']"
          @click="orderType = 'buy'"
        >
          買超排行
        </button>
        <button
          :class="['px-4 py-2 text-sm font-medium', orderType === 'sell' ? 'bg-down text-white' : 'bg-white text-gray-500 hover:bg-gray-50']"
          @click="orderType = 'sell'"
        >
          賣超排行
        </button>
      </div>
    </div>

    <!-- 買賣超排行表格 -->
    <div class="card p-0">
      <div class="border-b border-gray-100 px-4 py-3">
        <h2 class="font-display text-sm font-semibold text-gray-700">
          {{ orderType === 'buy' ? '買超' : '賣超' }}排行（前 30）
        </h2>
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
          :data="rankedData"
          row-key="stockId"
          empty-text="目前無排行資料"
          :on-row-click="(row) => goToStock(String(row['stockId']))"
        >
          <template #cell-rank="{ value }">
            <span :class="['font-mono text-xs font-semibold', (value as number) <= 3 ? 'text-up' : 'text-gray-400']">
              {{ value }}
            </span>
          </template>
          <template #cell-stockId="{ value }">
            <span class="font-mono text-sm font-semibold text-blue-600 hover:underline cursor-pointer">{{ value }}</span>
          </template>
          <template #cell-buyAmount="{ value }">
            <span class="font-mono text-xs text-up">{{ fmtAmt(value as number) }}</span>
          </template>
          <template #cell-sellAmount="{ value }">
            <span class="font-mono text-xs text-down">{{ fmtAmt(Math.abs(value as number)) }}</span>
          </template>
          <template #cell-netAmount="{ value }">
            <span :class="['font-mono text-xs font-semibold', (value as number) >= 0 ? 'text-up' : 'text-down']">
              {{ (value as number) >= 0 ? '+' : '' }}{{ fmtAmt(value as number) }}
            </span>
          </template>
        </DataTable>
      </div>
    </div>

    <!-- 連買/連賣篩選 -->
    <div class="card p-0">
      <div class="border-b border-gray-100 px-4 py-3">
        <h2 class="font-display text-sm font-semibold text-gray-700">
          連買／連賣篩選
        </h2>
      </div>
      <div class="p-4">
        <div class="mb-4 flex flex-wrap items-center gap-3">
          <div class="flex rounded-lg border border-gray-200 overflow-hidden">
            <button
              :class="['px-4 py-2 text-sm font-medium', continuousDirection === 'buy' ? 'bg-up text-white' : 'bg-white text-gray-500']"
              @click="continuousDirection = 'buy'"
            >
              連買
            </button>
            <button
              :class="['px-4 py-2 text-sm font-medium', continuousDirection === 'sell' ? 'bg-down text-white' : 'bg-white text-gray-500']"
              @click="continuousDirection = 'sell'"
            >
              連賣
            </button>
          </div>
          <AppSelect
            v-model="continuousDays"
            :options="daysOptions"
            class="w-24"
          />
          <AppSelect
            v-model="continuousType"
            :options="instTypeOptions"
            class="w-32"
          />
          <span class="text-sm text-gray-500">
            共 <strong class="text-gray-900">{{ continuousData.length }}</strong> 支
          </span>
        </div>

        <LoadingSkeleton
          v-if="continuousLoading"
          type="table"
          :rows="5"
        />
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
          :on-row-click="(row) => goToStock(String(row['stockId']))"
        >
          <template #cell-stockId="{ value }">
            <span class="font-mono text-sm font-semibold text-blue-600 cursor-pointer hover:underline">{{ value }}</span>
          </template>
          <template #cell-continuousDays="{ value }">
            <TrendBadge
              :days="value as number"
              :direction="continuousDirection"
              size="sm"
            />
          </template>
          <template #cell-totalNet="{ value }">
            <span :class="['font-mono text-xs font-semibold', (value as number) >= 0 ? 'text-up' : 'text-down']">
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

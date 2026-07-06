<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useStockStore } from '@/stores/stock.store'
import { useWatchlistStore } from '@/stores/watchlist.store'
import { useAuthStore } from '@/stores/auth.store'
import { KLineChart, InstitutionalChart, MarginChart, PieChart } from '@taiwan-stock/charts'
import {
  DataTable, LoadingSkeleton,
  NewsFeed, AppButton, AppInput, useStaggerIn,
} from '@taiwan-stock/ui'
import { stockApi } from '@taiwan-stock/api-client'
import type {
  BrokerRanking, BrokerDetail, SectorStockItem, BrokerConcentration, BrokerStreak,
  RevenueItem, FinancialItem, DividendItem, Valuation, HolderItem, EtfHoldings, StockScore,
  BacktestResult,
} from '@taiwan-stock/types'

type Interval = 'daily' | 'weekly' | 'monthly'
type TabKey = 'technical' | 'fundamental' | 'institutional' | 'margin' | 'broker' | 'dividend' | 'backtest' | 'news' | 'mops'
type InstType = 'foreign' | 'trust' | 'dealer' | 'total'

const route = useRoute()
const stockId = computed(() => route.params['id'] as string)
const rootEl = ref<HTMLElement>()
useStaggerIn(rootEl, '.card')

const stockStore = useStockStore()
const watchlistStore = useWatchlistStore()
const authStore = useAuthStore()

const { currentStock, quoteData, institutionalData, marginData, isLoading } = storeToRefs(stockStore)
const { watchlist } = storeToRefs(watchlistStore)
const { isLoggedIn } = storeToRefs(authStore)

const activeTab = ref<TabKey>('technical')
const interval = ref<Interval>('daily')
const instType = ref<InstType>('foreign')

const broker = ref<BrokerRanking | null>(null)
const brokerLoading = ref(false)
const concentration = ref<BrokerConcentration | null>(null)
const streak = ref<BrokerStreak | null>(null)

async function loadBroker(): Promise<void> {
  if (broker.value?.stockId === stockId.value) return
  brokerLoading.value = true
  try {
    broker.value = await stockApi.getBrokerRanking({ stockId: stockId.value, limit: 15 })
    concentration.value = await stockApi.getBrokerConcentration({ stockId: stockId.value }).catch(() => null)
  } catch {
    broker.value = { stockId: stockId.value, date: null, topBuy: [], topSell: [] }
  } finally {
    brokerLoading.value = false
  }
}

watch(activeTab, tab => { if (tab === 'broker') void loadBroker() })

// ── 基本面
const revenue = ref<RevenueItem[]>([])
const financials = ref<FinancialItem[]>([])
const dividends = ref<DividendItem[]>([])
const valuation = ref<Valuation | null>(null)
const holders = ref<HolderItem[]>([])
const etf = ref<EtfHoldings | null>(null)
const score = ref<StockScore | null>(null)
const fundLoading = ref(false)
let fundLoadedFor = ''

const isEtf = computed(() => /^00/.test(stockId.value))

// 行業比重：list 全顯，pie 取前 8 + 其餘合併
const industries = computed(() => etf.value?.industries ?? [])
const industryPie = computed(() => {
  const list = industries.value
  if (list.length <= 9) return list.map(i => ({ name: i.sector, value: i.weight }))
  const top = list.slice(0, 8)
  const rest = list.slice(8).reduce((s, i) => s + i.weight, 0)
  return [...top.map(i => ({ name: i.sector, value: i.weight })), { name: '其餘', value: Math.round(rest * 100) / 100 }]
})

async function loadFundamental(): Promise<void> {
  if (fundLoadedFor === stockId.value) return
  fundLoading.value = true
  try {
    if (isEtf.value) {
      const [e, v] = await Promise.all([
        stockApi.getEtfHoldings(stockId.value),
        stockApi.getValuation(stockId.value),
      ])
      etf.value = e; valuation.value = v
    } else {
      etf.value = null
      await stockApi.ensureFundamentals(stockId.value)
      const [r, f, d, v, h, s] = await Promise.all([
        stockApi.getRevenue(stockId.value),
        stockApi.getFinancials(stockId.value),
        stockApi.getDividends(stockId.value),
        stockApi.getValuation(stockId.value),
        stockApi.getHolders(stockId.value),
        stockApi.getScore(stockId.value),
      ])
      revenue.value = r; financials.value = f; dividends.value = d
      valuation.value = v; holders.value = h; score.value = s
    }
    fundLoadedFor = stockId.value
  } finally {
    fundLoading.value = false
  }
}

watch(activeTab, tab => { if (tab === 'fundamental') void loadFundamental() })

// 除權息分頁
const divLoading = ref(false)
let divLoadedFor = ''
async function loadDividend(): Promise<void> {
  if (divLoadedFor === stockId.value) return
  divLoading.value = true
  try {
    if (!isEtf.value) await stockApi.ensureFundamentals(stockId.value)
    dividends.value = await stockApi.getDividends(stockId.value)
    divLoadedFor = stockId.value
  } finally {
    divLoading.value = false
  }
}
watch(activeTab, tab => { if (tab === 'dividend') void loadDividend() })

// 回測分頁
const btFastPeriod = ref(5)
const btSlowPeriod = ref(20)
const btFrom = ref('')
const btTo = ref('')
const btLoading = ref(false)
const btError = ref('')
const btResult = ref<BacktestResult | null>(null)

async function runBacktest(): Promise<void> {
  btLoading.value = true
  btError.value = ''
  try {
    btResult.value = await stockApi.runBacktest({
      stockId: stockId.value,
      fastPeriod: btFastPeriod.value,
      slowPeriod: btSlowPeriod.value,
      from: btFrom.value || undefined,
      to: btTo.value || undefined,
    })
  } catch {
    btError.value = '回測失敗，請確認快線天數小於慢線天數'
    btResult.value = null
  } finally {
    btLoading.value = false
  }
}

const btColumns = [
  { key: 'entryDate', label: '進場日', align: 'left' as const },
  { key: 'entryPrice', label: '進場價', align: 'right' as const },
  { key: 'exitDate', label: '出場日', align: 'left' as const },
  { key: 'exitPrice', label: '出場價', align: 'right' as const },
  { key: 'returnPct', label: '報酬率%', align: 'right' as const },
]

const latestRev = computed(() => revenue.value[revenue.value.length - 1] ?? null)
const latestFin = computed(() => financials.value[financials.value.length - 1] ?? null)
const maxRevenue = computed(() => Math.max(1, ...revenue.value.map(r => r.revenue ?? 0)))
const maxEps = computed(() => Math.max(0.01, ...financials.value.map(f => Math.abs(f.eps ?? 0))))
const revBars = computed(() => revenue.value.slice(-24))
const epsBars = computed(() => financials.value.slice(-12))
const latestHolder = computed(() => holders.value[holders.value.length - 1] ?? null)
const marginBars = computed(() => {
  const f = latestFin.value
  if (!f) return []
  return [
    { label: '毛利率', value: f.grossMargin },
    { label: '營益率', value: f.opMargin },
    { label: '淨利率', value: f.netMargin },
  ]
})

function fmtRevenue(v: number | null): string {
  if (v == null) return '—'
  return `${(v / 1e5).toFixed(1)} 億` // 千元 → 億
}
function fmtYM(ym: string): string {
  return `${ym.slice(0, 3)}/${ym.slice(3)}`
}
function pctStr(v: number | null | undefined): string {
  if (v == null) return '—'
  return `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`
}
const PIE_PALETTE = ['#6aa9f0', '#7c6df0', '#e8893f', '#e9c84a', '#3b82f6', '#10b77a', '#e63950', '#8b5cf6', '#14b8a6', '#f472b6', '#94a3b8']
function pieColor(i: number): string {
  return PIE_PALETTE[i % PIE_PALETTE.length]!
}

// 分點價位別明細（點分點展開）
const expandedBroker = ref<string | null>(null)
const brokerDetail = ref<BrokerDetail | null>(null)
const detailLoading = ref(false)

async function toggleBrokerDetail(brokerName: string): Promise<void> {
  if (expandedBroker.value === brokerName) {
    expandedBroker.value = null
    return
  }
  expandedBroker.value = brokerName
  detailLoading.value = true
  brokerDetail.value = null
  streak.value = null
  try {
    const [detail, s] = await Promise.all([
      stockApi.getBrokerDetail({ stockId: stockId.value, brokerName }),
      stockApi.getBrokerStreak({ stockId: stockId.value, brokerName }).catch(() => null),
    ])
    brokerDetail.value = detail
    streak.value = s
  } finally {
    detailLoading.value = false
  }
}

const isInWatchlist = computed(() =>
  watchlist.value.some(w => w.stockId === stockId.value)
)

// ── 報價衍生指標
const q = computed(() => currentStock.value?.latestQuote ?? null)

const amplitude = computed(() => {
  const lq = q.value
  if (!lq || !lq.prevClose) return null
  return ((lq.high - lq.low) / lq.prevClose) * 100
})

// 依漲跌方向上色（台股：紅漲綠跌）。比較基準為昨收。
function priceClass(price: number | null | undefined): string {
  const base = q.value?.prevClose
  if (price == null || base == null) return 'text-gray-700'
  if (price > base) return 'text-up'
  if (price < base) return 'text-down'
  return 'text-gray-700'
}

function fmtValue(v: number | null | undefined): string {
  if (v == null) return '—'
  if (v >= 1e8) return `${(v / 1e8).toFixed(1)}億`
  if (v >= 1e4) return `${(v / 1e4).toFixed(0)}萬`
  return v.toLocaleString()
}

// ── 同類股
const peers = ref<SectorStockItem[]>([])

async function loadPeers(sector: string | null): Promise<void> {
  if (!sector) { peers.value = []; return }
  try {
    const res = await stockApi.getSectorStocks(sector)
    peers.value = res.stocks.filter(s => s.stockId !== stockId.value).slice(0, 12)
  } catch {
    peers.value = []
  }
}

onMounted(() => { void loadAll() })
watch(stockId, () => { void loadAll() })

async function loadAll(): Promise<void> {
  const id = stockId.value
  broker.value = null
  if (activeTab.value === 'broker') void loadBroker()
  await Promise.all([
    stockStore.fetchStock(id),
    stockStore.fetchQuote(id, { interval: interval.value, limit: 250 }),
    stockStore.fetchInstitutional(id, 60),
    stockStore.fetchMargin(id, 60),
  ])
  void loadPeers(currentStock.value?.sector ?? null)
  if (isLoggedIn.value) {
    await watchlistStore.fetchWatchlist()
  }
}

async function onIntervalChange(iv: Interval): Promise<void> {
  interval.value = iv
  await stockStore.fetchQuote(stockId.value, { interval: iv, limit: 250 })
}

async function toggleWatchlist(): Promise<void> {
  if (!isLoggedIn.value) return
  if (isInWatchlist.value) {
    await watchlistStore.remove(stockId.value)
  } else {
    await watchlistStore.add(stockId.value)
  }
}

const instColumns = [
  { key: 'date', label: '日期', align: 'left' as const },
  { key: 'foreignNet', label: '外資', align: 'right' as const, sortable: true },
  { key: 'trustNet', label: '投信', align: 'right' as const, sortable: true },
  { key: 'dealerNet', label: '自營', align: 'right' as const, sortable: true },
  { key: 'totalNet', label: '合計', align: 'right' as const, sortable: true },
]

const marginColumns = [
  { key: 'date', label: '日期', align: 'left' as const },
  { key: 'marginBalance', label: '融資餘額', align: 'right' as const },
  { key: 'marginChange', label: '融資增減', align: 'right' as const, sortable: true },
  { key: 'shortBalance', label: '融券餘額', align: 'right' as const },
  { key: 'shortChange', label: '融券增減', align: 'right' as const, sortable: true },
  { key: 'ratio', label: '券資比', align: 'right' as const },
]

// 法人 net 為股數 → 顯示張（1000 股）
function fmtNet(v: number): string {
  const lots = Math.round(v / 1000)
  const abs = Math.abs(lots)
  const sign = lots >= 0 ? '+' : '-'
  if (abs >= 1e4) return `${sign}${(abs / 1e4).toFixed(1)}萬張`
  return `${lots >= 0 ? '+' : ''}${lots.toLocaleString()}張`
}

function fmtShares(v: number): string {
  const abs = Math.abs(v)
  const sign = v > 0 ? '+' : v < 0 ? '-' : ''
  if (abs >= 1e7) return `${sign}${(abs / 1e7).toFixed(1)}萬張`
  if (abs >= 1e3) return `${sign}${Math.round(abs / 1e3).toLocaleString()}張`
  return `${sign}${abs.toLocaleString()}股`
}

// BSR 分點名稱為「4 碼券商代號 + 中文名」黏在一起，且名稱含全形 padding 空白。
function fmtBroker(name: string): string {
  const code = name.slice(0, 4)
  const label = name.slice(4).replace(/[\s　]+/g, '')
  return label ? `${code} ${label}` : name
}

const tabs: { key: TabKey; label: string }[] = [
  { key: 'technical', label: '技術分析' },
  { key: 'fundamental', label: '基本面' },
  { key: 'institutional', label: '法人動向' },
  { key: 'margin', label: '融資融券' },
  { key: 'broker', label: '分點進出' },
  { key: 'dividend', label: '除權息' },
  { key: 'backtest', label: '回測' },
  { key: 'news', label: '相關新聞' },
  { key: 'mops', label: '重大訊息' },
]
</script>

<template>
  <div
    ref="rootEl"
    class="space-y-4"
  >
    <!-- 股票頭部 -->
    <div v-if="isLoading && !currentStock">
      <LoadingSkeleton type="card" />
    </div>
    <div
      v-else-if="currentStock"
      class="card"
    >
      <div class="flex flex-wrap items-start justify-between gap-4">
        <!-- 名稱 + 報價 -->
        <div class="flex flex-wrap items-end gap-x-6 gap-y-2">
          <div>
            <div class="flex items-center gap-2">
              <h1 class="font-display text-xl font-bold tracking-tight text-gray-900">
                {{ currentStock.name }}
              </h1>
              <span class="font-mono text-sm text-gray-400">{{ currentStock.id }}</span>
              <span class="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
                {{ currentStock.market }}
              </span>
              <span
                v-if="currentStock.sector"
                class="rounded-full bg-up-soft px-2 py-0.5 text-xs text-up"
              >{{ currentStock.sector.replace('類指數', '') }}</span>
            </div>
            <div
              v-if="q"
              class="mt-2 flex items-end gap-3"
            >
              <span
                class="font-mono text-3xl font-semibold leading-none"
                :class="priceClass(q.close)"
              >{{ q.close.toFixed(2) }}</span>
              <span
                v-if="q.change != null"
                class="mb-0.5 font-mono text-sm"
                :class="q.change >= 0 ? 'text-up' : 'text-down'"
              >
                {{ q.change >= 0 ? '▲' : '▼' }}{{ Math.abs(q.change).toFixed(2) }}
                ({{ q.changePct != null ? `${q.changePct >= 0 ? '+' : ''}${q.changePct.toFixed(2)}%` : '—' }})
              </span>
            </div>
            <div
              v-if="q"
              class="mt-1 font-mono text-xs text-gray-400"
            >{{ q.date.slice(0, 10) }} 收盤</div>
          </div>
        </div>

        <AppButton
          v-if="isLoggedIn"
          :variant="isInWatchlist ? 'default' : 'outline'"
          size="sm"
          @click="toggleWatchlist"
        >
          {{ isInWatchlist ? '★ 已追蹤' : '☆ 加入自選' }}
        </AppButton>
      </div>

      <!-- 指標條 -->
      <div
        v-if="q"
        class="mt-4 grid grid-cols-3 gap-x-4 gap-y-2.5 border-t border-gray-100 pt-3 sm:grid-cols-4 lg:grid-cols-8"
      >
        <div class="stat-cell">
          <span class="stat-k">昨收</span>
          <span class="stat-v">{{ q.prevClose != null ? q.prevClose.toFixed(2) : '—' }}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-k">開盤</span>
          <span class="stat-v" :class="priceClass(q.open)">{{ q.open.toFixed(2) }}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-k">最高</span>
          <span class="stat-v" :class="priceClass(q.high)">{{ q.high.toFixed(2) }}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-k">最低</span>
          <span class="stat-v" :class="priceClass(q.low)">{{ q.low.toFixed(2) }}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-k">振幅</span>
          <span class="stat-v">{{ amplitude != null ? `${amplitude.toFixed(2)}%` : '—' }}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-k">成交量</span>
          <span class="stat-v">{{ Math.round(q.volume / 1000).toLocaleString() }}張</span>
        </div>
        <div class="stat-cell">
          <span class="stat-k">成交值</span>
          <span class="stat-v">{{ fmtValue(q.value) }}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-k">成交筆數</span>
          <span class="stat-v">{{ q.transactionCount != null ? q.transactionCount.toLocaleString() : '—' }}</span>
        </div>
      </div>

      <!-- 同類股 -->
      <div
        v-if="peers.length"
        class="mt-3 border-t border-gray-100 pt-3"
      >
        <div class="mb-2 text-xs font-semibold text-gray-400">同類股</div>
        <div class="flex flex-wrap gap-2">
          <router-link
            v-for="p in peers"
            :key="p.stockId"
            :to="`/stocks/${p.stockId}`"
            class="flex items-center gap-1.5 rounded-md border border-gray-100 px-2 py-1 text-xs hover:bg-gray-50"
          >
            <span class="text-gray-700">{{ p.stockName }}</span>
            <span
              class="font-mono"
              :class="(p.changePct ?? 0) > 0 ? 'text-up' : (p.changePct ?? 0) < 0 ? 'text-down' : 'text-gray-400'"
            >{{ p.changePct == null ? '—' : `${p.changePct > 0 ? '+' : ''}${p.changePct.toFixed(2)}%` }}</span>
          </router-link>
        </div>
      </div>
    </div>

    <!-- Tabs -->
    <div class="card p-0">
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
        <div
          v-if="activeTab === 'technical'"
          class="space-y-3"
        >
          <LoadingSkeleton
            v-if="isLoading && !quoteData.length"
            type="chart"
          />
          <template v-else>
            <KLineChart
              :data="quoteData"
              :interval="interval"
              :height="380"
              @interval-change="onIntervalChange"
            />
          </template>
        </div>

        <!-- Tab: 基本面 -->
        <div v-else-if="activeTab === 'fundamental'" class="space-y-5">
          <LoadingSkeleton v-if="fundLoading" type="table" :rows="8" />

          <!-- ETF：成分股 + 權重 -->
          <template v-else-if="isEtf">
            <!-- 基本資料 -->
            <div v-if="etf?.info?.length" class="fund-sec">
              <div class="fund-hd">基本資料</div>
              <div class="info-grid">
                <div v-for="[k, v] in etf.info" :key="k" class="info-cell">
                  <span class="info-k">{{ k }}</span>
                  <a v-if="/^https?:/.test(v)" :href="v" target="_blank" rel="noopener" class="info-v info-link">{{ v }}</a>
                  <span v-else class="info-v">{{ v }}</span>
                </div>
              </div>
            </div>

            <div v-if="valuation?.dividendYield != null" class="kpi-grid">
              <div class="kpi">
                <span class="kpi-k">現金殖利率</span>
                <span class="kpi-v">{{ valuation.dividendYield }}</span>
                <span class="kpi-x">%</span>
              </div>
            </div>
            <!-- 行業比重 -->
            <div v-if="industries.length" class="fund-sec">
              <div class="fund-hd">行業比重</div>
              <div class="ind-row">
                <div class="ind-pie">
                  <PieChart :data="industryPie" :height="240" />
                </div>
                <div class="ind-list">
                  <div v-for="(ind, i) in industries" :key="ind.sector" class="ind-item">
                    <span class="ind-dot" :style="{ background: pieColor(i) }" />
                    <span class="ind-name">{{ ind.sector }}</span>
                    <span class="ind-w num">{{ ind.weight.toFixed(2) }}%</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="fund-sec">
              <div class="fund-hd-row">
                <span class="fund-hd">成分股與權重</span>
                <span class="fund-hd-side">{{ etf?.holdings.length ?? 0 }} 檔<span v-if="etf?.updatedDate"> · {{ etf.updatedDate.slice(0, 10) }}</span></span>
              </div>
              <div v-if="!etf?.holdings.length" class="fund-empty">無成分資料</div>
              <table v-else class="fund-table etf-table">
                <thead><tr><th>#</th><th>成分股</th><th>權重</th><th>權重占比</th></tr></thead>
                <tbody>
                  <tr v-for="(h, i) in etf.holdings" :key="h.stockId">
                    <td class="num">{{ i + 1 }}</td>
                    <td style="text-align:left">
                      <router-link :to="`/stocks/${h.stockId}`" class="etf-link">{{ h.stockName }}</router-link>
                      <span class="num" style="color:var(--muted);font-size:0.66rem;margin-left:0.35rem">{{ h.stockId }}</span>
                    </td>
                    <td class="num" style="font-weight:600">{{ h.weight?.toFixed(2) }}%</td>
                    <td>
                      <div class="etf-bar-track"><div class="etf-bar-fill" :style="{ width: `${Math.min(100, (h.weight ?? 0) / (etf.holdings[0]?.weight ?? 1) * 100)}%` }" /></div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>

          <template v-else>
            <!-- 財務體質評分 -->
            <div v-if="score" class="fund-sec">
              <div class="fund-hd">財務體質評分</div>
              <div class="score-row">
                <div class="score-badge" :class="`grade-${score.grade}`">{{ score.grade }}</div>
                <div class="score-composite">{{ score.composite }}<span class="score-x">/ 100</span></div>
                <div class="score-bars">
                  <div v-for="b in score.breakdown" :key="b.label" class="score-bar-item">
                    <span class="score-bar-label">{{ b.label }}</span>
                    <div class="score-bar-track"><div class="score-bar-fill" :style="{ width: `${b.score}%` }" /></div>
                    <span class="score-bar-value num">{{ Math.round(b.score) }}</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- 估值 + 最新月營收 + EPS：重點數據卡 -->
            <div class="kpi-grid">
              <div class="kpi">
                <span class="kpi-k">本益比 PE</span>
                <span class="kpi-v">{{ valuation?.pe ?? '—' }}</span>
                <span class="kpi-x">
                  <template v-if="valuation?.pe != null">倍</template>
                  <template v-else-if="valuation && valuation.ttmEps != null && valuation.ttmEps <= 0">近四季EPS {{ valuation.ttmEps }} 虧損</template>
                  <template v-else>無 EPS 資料</template>
                </span>
              </div>
              <div class="kpi">
                <span class="kpi-k">股價淨值比 PB</span>
                <span class="kpi-v">{{ valuation?.pb ?? '—' }}</span>
                <span class="kpi-x">倍</span>
              </div>
              <div class="kpi">
                <span class="kpi-k">現金殖利率</span>
                <span class="kpi-v">{{ valuation?.dividendYield != null ? valuation.dividendYield : '—' }}</span>
                <span class="kpi-x">%</span>
              </div>
              <div class="kpi" v-if="latestFin">
                <span class="kpi-k">EPS（{{ latestFin.period }}）</span>
                <span class="kpi-v" :class="(latestFin.eps ?? 0) >= 0 ? 'is-up' : 'is-dn'">{{ latestFin.eps ?? '—' }}</span>
                <span class="kpi-x">元</span>
              </div>
            </div>

            <!-- 月營收趨勢 -->
            <div class="fund-sec">
              <div class="fund-hd-row">
                <span class="fund-hd">月營收趨勢（近 {{ revBars.length }} 月，億）</span>
                <span v-if="latestRev" class="fund-hd-side">
                  最新 <b class="is-up">{{ fmtRevenue(latestRev.revenue) }}</b>
                  · 年增 <b :class="(latestRev.yoyPct ?? 0) >= 0 ? 'is-up' : 'is-dn'">{{ pctStr(latestRev.yoyPct) }}</b>
                </span>
              </div>
              <div v-if="!revBars.length" class="fund-empty">無營收資料</div>
              <div v-else class="bar-chart">
                <div v-for="r in revBars" :key="r.yearMonth" class="bc-col" :title="`${fmtYM(r.yearMonth)}: ${fmtRevenue(r.revenue)} (YoY ${pctStr(r.yoyPct)})`">
                  <div class="bc-wrap">
                    <div class="bc-bar" :class="(r.yoyPct ?? 0) >= 0 ? 'bc-up' : 'bc-dn'" :style="{ height: `${((r.revenue ?? 0) / maxRevenue) * 100}%` }" />
                  </div>
                  <span class="bc-x num">{{ r.yearMonth.slice(3) }}</span>
                </div>
              </div>
            </div>

            <!-- 季 EPS 趨勢 + 獲利結構 -->
            <div class="grid gap-5 md:grid-cols-2">
              <div class="fund-sec">
                <div class="fund-hd">季 EPS（近 {{ epsBars.length }} 季）</div>
                <div v-if="!epsBars.length" class="fund-empty">無財報資料</div>
                <div v-else class="bar-chart">
                  <div v-for="f in epsBars" :key="f.period" class="bc-col" :title="`${f.period}: EPS ${f.eps}`">
                    <div class="bc-wrap">
                      <div class="bc-bar" :class="(f.eps ?? 0) >= 0 ? 'bc-up' : 'bc-dn'" :style="{ height: `${(Math.abs(f.eps ?? 0) / maxEps) * 100}%` }" />
                    </div>
                    <span class="bc-x num">{{ f.period.slice(2) }}</span>
                  </div>
                </div>
              </div>
              <div class="fund-sec" v-if="latestFin">
                <div class="fund-hd">獲利結構（{{ latestFin.period }}）</div>
                <div class="margin-bars">
                  <div class="mbar" v-for="m in marginBars" :key="m.label">
                    <div class="mbar-top"><span>{{ m.label }}</span><span class="num" :class="(m.value ?? 0) >= 0 ? 'is-up' : 'is-dn'">{{ m.value != null ? `${m.value}%` : '—' }}</span></div>
                    <div class="mbar-track"><div class="mbar-fill" :style="{ width: `${Math.max(0, Math.min(100, m.value ?? 0))}%` }" /></div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 股利 + 大戶 -->
            <div class="fund-sec">
              <div class="fund-hd">大戶持股（持股 &gt;1000 張）</div>
              <div v-if="!latestHolder" class="fund-empty">無大戶資料</div>
              <div v-else class="holder-now">
                <div class="holder-bar-row">
                  <span class="holder-pct is-up">{{ latestHolder.bigHolderPct }}%</span>
                  <div class="holder-track"><div class="holder-fill" :style="{ width: `${latestHolder.bigHolderPct ?? 0}%` }" /></div>
                </div>
                <span class="holder-sub">{{ latestHolder.bigHolderCount?.toLocaleString() }} 位大戶 · 總股東 {{ latestHolder.totalHolders?.toLocaleString() }} 人</span>
              </div>
            </div>

            <p class="fund-note">※ 股利與除權息詳見「除權息」分頁。趨勢資料隨排程累積補齊。</p>
          </template>
        </div>

        <!-- Tab: 除權息 -->
        <div v-else-if="activeTab === 'dividend'" class="space-y-4">
          <LoadingSkeleton v-if="divLoading" type="table" :rows="8" />
          <template v-else>
            <div v-if="!dividends.length" class="py-8 text-center text-sm text-gray-400">無股利資料</div>
            <table v-else class="fund-table div-table">
              <thead>
                <tr>
                  <th>所屬期間</th><th>除息日</th><th>現金</th><th>股票</th><th>合計</th>
                  <th>除息前價</th><th>填息狀態</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="d in dividends" :key="`${d.year}-${d.period}`">
                  <td class="num">{{ d.year }}{{ d.period !== '1' ? ` Q${d.period}` : '' }}</td>
                  <td class="num" style="color:var(--muted)">{{ d.exDate ?? '—' }}</td>
                  <td class="num is-up">{{ d.cash > 0 ? d.cash.toFixed(2) : '—' }}</td>
                  <td class="num">{{ d.stock > 0 ? d.stock.toFixed(2) : '—' }}</td>
                  <td class="num" style="font-weight:600">{{ (d.cash + d.stock).toFixed(2) }}</td>
                  <td class="num" style="color:var(--muted)">{{ d.refPrice != null ? d.refPrice.toFixed(2) : '—' }}</td>
                  <td>
                    <span v-if="d.filled === true" class="fill-tag fill-ok">已填息 · {{ d.fillDays }} 日</span>
                    <span v-else-if="d.filled === false" class="fill-tag fill-no">未填息 {{ d.gapPct != null ? `${d.gapPct.toFixed(1)}%` : '' }}</span>
                    <span v-else class="fill-tag fill-na">—</span>
                  </td>
                </tr>
              </tbody>
            </table>
            <p class="fund-note">填息：除息後收盤價漲回除息前一日收盤即為填息；填息日數為交易日。</p>
          </template>
        </div>

        <!-- Tab: 回測 -->
        <div v-else-if="activeTab === 'backtest'" class="space-y-4">
          <div class="fund-sec">
            <div class="fund-hd">均線黃金/死亡交叉回測</div>
            <div class="bt-form">
              <AppInput v-model.number="btFastPeriod" label="快線天數" type="number" />
              <AppInput v-model.number="btSlowPeriod" label="慢線天數" type="number" />
              <AppInput v-model="btFrom" label="起始日期" placeholder="YYYY-MM-DD" />
              <AppInput v-model="btTo" label="結束日期" placeholder="YYYY-MM-DD" />
              <AppButton :loading="btLoading" @click="runBacktest">執行回測</AppButton>
            </div>
            <p class="fund-note">快線上穿慢線（黃金交叉）於次日開盤進場；下穿（死亡交叉）於次日開盤出場，避免同根K棒 look-ahead bias。</p>
            <p v-if="btError" class="fund-note is-dn">{{ btError }}</p>
          </div>

          <template v-if="btResult">
            <div class="kpi-grid">
              <div class="kpi">
                <span class="kpi-k">交易次數</span>
                <span class="kpi-v">{{ btResult.tradeCount }}</span>
              </div>
              <div class="kpi">
                <span class="kpi-k">勝率</span>
                <span class="kpi-v" :class="btResult.winRate >= 50 ? 'is-up' : 'is-dn'">{{ btResult.winRate }}</span>
                <span class="kpi-x">%</span>
              </div>
              <div class="kpi">
                <span class="kpi-k">總報酬率</span>
                <span class="kpi-v" :class="btResult.totalReturnPct >= 0 ? 'is-up' : 'is-dn'">{{ btResult.totalReturnPct }}</span>
                <span class="kpi-x">%</span>
              </div>
              <div class="kpi">
                <span class="kpi-k">最大回落</span>
                <span class="kpi-v is-dn">{{ btResult.maxDrawdownPct }}</span>
                <span class="kpi-x">%</span>
              </div>
            </div>

            <div class="fund-sec">
              <div class="fund-hd-row">
                <span class="fund-hd">交易明細</span>
                <span class="fund-hd-side">最終資金 {{ fmtValue(btResult.finalCapital) }}</span>
              </div>
              <DataTable
                :columns="btColumns"
                :data="btResult.trades"
                row-key="entryDate"
                empty-text="無交易紀錄"
              />
            </div>
          </template>
        </div>

        <!-- Tab: 法人動向 -->
        <div
          v-else-if="activeTab === 'institutional'"
          class="space-y-4"
        >
          <LoadingSkeleton
            v-if="isLoading && !institutionalData.length"
            type="chart"
          />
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
                <span
                  :class="(value as number) >= 0 ? 'text-up' : 'text-down'"
                  class="font-mono text-xs"
                >
                  {{ fmtNet(value as number) }}
                </span>
              </template>
              <template #cell-trustNet="{ value }">
                <span
                  :class="(value as number) >= 0 ? 'text-up' : 'text-down'"
                  class="font-mono text-xs"
                >
                  {{ fmtNet(value as number) }}
                </span>
              </template>
              <template #cell-dealerNet="{ value }">
                <span
                  :class="(value as number) >= 0 ? 'text-up' : 'text-down'"
                  class="font-mono text-xs"
                >
                  {{ fmtNet(value as number) }}
                </span>
              </template>
              <template #cell-totalNet="{ value }">
                <span
                  :class="(value as number) >= 0 ? 'text-up font-semibold' : 'text-down font-semibold'"
                  class="font-mono text-xs"
                >
                  {{ fmtNet(value as number) }}
                </span>
              </template>
            </DataTable>
          </template>
        </div>

        <!-- Tab: 融資融券 -->
        <div
          v-else-if="activeTab === 'margin'"
          class="space-y-4"
        >
          <LoadingSkeleton
            v-if="isLoading && !marginData.length"
            type="chart"
          />
          <template v-else>
            <MarginChart
              :data="marginData"
              :height="220"
            />
            <DataTable
              :columns="marginColumns"
              :data="marginData"
              row-key="date"
              empty-text="無融資融券資料"
            >
              <template #cell-marginChange="{ value }">
                <span
                  :class="(value as number) >= 0 ? 'text-up' : 'text-down'"
                  class="font-mono text-xs"
                >
                  {{ (value as number) >= 0 ? '+' : '' }}{{ (value as number).toLocaleString() }}
                </span>
              </template>
              <template #cell-shortChange="{ value }">
                <span
                  :class="(value as number) >= 0 ? 'text-down' : 'text-up'"
                  class="font-mono text-xs"
                >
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

        <!-- Tab: 分點進出 -->
        <div v-else-if="activeTab === 'broker'">
          <div v-if="brokerLoading">
            <p class="mb-3 text-center text-xs text-gray-400">
              首次查詢需即時爬取分點資料，約需 10 秒，請稍候…
            </p>
            <LoadingSkeleton type="table" />
          </div>
          <div
            v-else-if="!broker || (!broker.topBuy.length && !broker.topSell.length)"
            class="py-8 text-center text-sm text-gray-400"
          >
            無分點資料
          </div>
          <div v-else>
            <p class="mb-2 text-xs text-gray-400">
              點分點名稱可展開價位別明細
              <span v-if="concentration" class="ml-2 text-gray-500">
                · 前 {{ concentration.topN }} 大分點集中度 <b class="text-gray-700">{{ concentration.concentrationPct }}%</b>
              </span>
            </p>
            <div class="grid gap-4 md:grid-cols-2">
              <div>
                <div class="mb-2 text-sm font-semibold text-up">買超分點</div>
                <table class="w-full text-sm">
                  <tbody>
                    <tr
                      v-for="(b, i) in broker.topBuy"
                      :key="b.brokerName"
                      class="cursor-pointer border-b border-gray-50 hover:bg-gray-50"
                      :class="expandedBroker === b.brokerName && 'bg-up-soft'"
                      @click="toggleBrokerDetail(b.brokerName)"
                    >
                      <td class="w-6 py-1.5 text-center text-xs text-gray-400">{{ i + 1 }}</td>
                      <td class="py-1.5 text-gray-700">
                        {{ fmtBroker(b.brokerName) }}
                        <span v-if="b.tag" class="ml-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-600">{{ b.tag }}</span>
                      </td>
                      <td class="py-1.5 text-right font-mono text-up">{{ fmtShares(b.net) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div>
                <div class="mb-2 text-sm font-semibold text-down">賣超分點</div>
                <table class="w-full text-sm">
                  <tbody>
                    <tr
                      v-for="(b, i) in broker.topSell"
                      :key="b.brokerName"
                      class="cursor-pointer border-b border-gray-50 hover:bg-gray-50"
                      :class="expandedBroker === b.brokerName && 'bg-up-soft'"
                      @click="toggleBrokerDetail(b.brokerName)"
                    >
                      <td class="w-6 py-1.5 text-center text-xs text-gray-400">{{ i + 1 }}</td>
                      <td class="py-1.5 text-gray-700">
                        {{ fmtBroker(b.brokerName) }}
                        <span v-if="b.tag" class="ml-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-600">{{ b.tag }}</span>
                      </td>
                      <td class="py-1.5 text-right font-mono text-down">{{ fmtShares(b.net) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <!-- 價位別明細 -->
            <div
              v-if="expandedBroker"
              class="mt-4 rounded-lg border border-gray-100 bg-gray-50/50 p-3"
            >
              <div class="mb-2 text-sm font-semibold text-gray-700">
                {{ expandedBroker ? fmtBroker(expandedBroker) : "" }} — 價位別明細
                <span
                  v-if="streak && streak.currentStreak > 0"
                  class="ml-2 rounded px-1.5 py-0.5 text-xs font-medium"
                  :class="streak.direction === 'buy' ? 'bg-up-soft text-up' : 'bg-down-soft text-down'"
                >
                  連續{{ streak.direction === 'buy' ? '買超' : '賣超' }} {{ streak.currentStreak }} 日
                </span>
              </div>
              <LoadingSkeleton
                v-if="detailLoading"
                type="table"
                :rows="4"
              />
              <div
                v-else-if="!brokerDetail || !brokerDetail.levels.length"
                class="py-3 text-center text-xs text-gray-400"
              >
                無明細資料
              </div>
              <table
                v-else
                class="w-full text-sm"
              >
                <thead>
                  <tr class="text-xs text-gray-400">
                    <th class="py-1.5 text-left font-medium">價格</th>
                    <th class="py-1.5 text-right font-medium">買進</th>
                    <th class="py-1.5 text-right font-medium">賣出</th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="lv in brokerDetail.levels"
                    :key="lv.price"
                    class="border-t border-gray-100"
                  >
                    <td class="py-1 font-mono text-gray-700">{{ lv.price.toFixed(2) }}</td>
                    <td class="py-1 text-right font-mono text-up">{{ lv.buy ? lv.buy.toLocaleString() : '—' }}</td>
                    <td class="py-1 text-right font-mono text-down">{{ lv.sell ? lv.sell.toLocaleString() : '—' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- Tab: 相關新聞 -->
        <div v-else-if="activeTab === 'news'">
          <NewsFeed :stock-id="stockId" />
        </div>

        <!-- Tab: 重大訊息 -->
        <div v-else-if="activeTab === 'mops'">
          <NewsFeed
            :stock-id="stockId"
            category="major_announcement"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.stat-cell {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}

/* 基本面 */
.kpi-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 0.6rem; }
@media (min-width: 640px) { .kpi-grid { grid-template-columns: repeat(4, 1fr); } }
.kpi { display: flex; flex-direction: column; gap: 0.15rem; padding: 0.7rem 0.85rem; border: 1px solid var(--bd); border-radius: 10px; background: var(--sf); }
.kpi-k { font-size: 0.7rem; color: var(--muted); }
.kpi-v { font-family: var(--font-mono); font-size: 1.5rem; font-weight: 700; color: var(--txt); line-height: 1.1; }
.kpi-x { font-size: 0.66rem; color: var(--muted); }

.fund-sec { border: 1px solid var(--bd); border-radius: 12px; padding: 0.9rem 1rem; }
.fund-hd { font-size: 0.8rem; font-weight: 700; color: var(--txt); margin-bottom: 0.7rem; }
.fund-empty { font-size: 0.8rem; color: var(--muted); padding: 0.5rem 0; }

.fund-hd-row { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 0.7rem; flex-wrap: wrap; gap: 0.5rem; }
.fund-hd-side { font-size: 0.74rem; color: var(--muted); }
.bar-chart { display: flex; align-items: flex-end; gap: 2px; height: 120px; }
.bc-col { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 3px; min-width: 0; }
.bc-wrap { width: 100%; height: 96px; display: flex; align-items: flex-end; }
.bc-bar { width: 100%; min-height: 2px; border-radius: 2px 2px 0 0; transition: height 0.4s ease; }
.bc-up { background: linear-gradient(180deg, var(--up), var(--up-soft)); }
.bc-dn { background: linear-gradient(180deg, var(--dn), var(--dn-soft)); }
.bc-x { font-size: 0.5rem; color: var(--muted); white-space: nowrap; }

.margin-bars { display: flex; flex-direction: column; gap: 0.65rem; }
.mbar-top { display: flex; justify-content: space-between; font-size: 0.78rem; margin-bottom: 0.25rem; color: #475569; }
.mbar-track { height: 0.55rem; background: var(--bg); border-radius: 999px; overflow: hidden; }
.mbar-fill { height: 100%; background: linear-gradient(90deg, var(--up-soft), var(--up)); border-radius: 999px; transition: width 0.4s ease; }

.fund-table { width: 100%; font-size: 0.82rem; }
.fund-table th { text-align: right; padding: 0.35rem 0.5rem; font-size: 0.7rem; color: var(--muted); font-weight: 600; border-bottom: 1px solid var(--bd); }
.fund-table th:first-child { text-align: left; }
.fund-table td { text-align: right; padding: 0.4rem 0.5rem; border-bottom: 1px solid #f1f5f9; }
.fund-table td:first-child { text-align: left; color: var(--muted); }

.holder-now { display: flex; flex-direction: column; gap: 0.5rem; }
.holder-bar-row { display: flex; align-items: center; gap: 0.75rem; }
.holder-pct { font-family: var(--font-mono); font-size: 1.7rem; font-weight: 700; }
.holder-track { flex: 1; height: 0.6rem; background: var(--bg); border-radius: 999px; overflow: hidden; }
.holder-fill { height: 100%; background: linear-gradient(90deg, var(--up-soft), var(--up)); border-radius: 999px; transition: width 0.4s ease; }
.holder-sub { font-size: 0.72rem; color: var(--muted); }

.fund-note { font-size: 0.72rem; color: var(--muted); }
.is-up { color: var(--up); }
.is-dn { color: var(--dn); }

.div-table th, .div-table td { text-align: right; }
.div-table th:first-child, .div-table td:first-child { text-align: left; }
.div-table td:last-child, .div-table th:last-child { text-align: center; }
.fill-tag { font-size: 0.72rem; font-weight: 600; padding: 0.12rem 0.5rem; border-radius: 5px; white-space: nowrap; }
.fill-ok { color: var(--up); background: var(--up-soft); }
.fill-no { color: var(--dn); background: var(--dn-soft); }
.fill-na { color: var(--muted); }

.etf-table td { padding: 0.45rem 0.5rem; }
.etf-table th:nth-child(1), .etf-table td:nth-child(1) { width: 2.5rem; text-align: center; color: var(--muted); }
.etf-table th:nth-child(2), .etf-table td:nth-child(2) { text-align: left; }
.etf-table th:nth-child(3), .etf-table td:nth-child(3) { text-align: right; width: 5rem; }
.etf-table th:nth-child(4), .etf-table td:nth-child(4) { text-align: left; width: 40%; }
.etf-link { color: var(--txt); font-weight: 600; text-decoration: none; }
.etf-link:hover { color: var(--up); }

.info-grid { display: grid; grid-template-columns: 1fr; gap: 0; }
@media (min-width: 768px) { .info-grid { grid-template-columns: 1fr 1fr; column-gap: 1.5rem; } }
.info-cell { display: grid; grid-template-columns: 6.5rem 1fr; gap: 0.5rem; align-items: start; padding: 0.55rem 0; border-bottom: 1px solid #f1f5f9; }
.info-k { font-size: 0.78rem; color: var(--muted); }
.info-v { font-size: 0.82rem; color: var(--txt); word-break: break-all; }
.info-link { color: #2563eb; text-decoration: none; }
.info-link:hover { text-decoration: underline; }

.ind-row { display: grid; grid-template-columns: 1fr; gap: 1rem; }
@media (min-width: 768px) { .ind-row { grid-template-columns: 1fr 1fr; align-items: center; } }
.ind-list { display: flex; flex-direction: column; gap: 0.1rem; max-height: 240px; overflow-y: auto; }
.ind-item { display: flex; align-items: center; gap: 0.5rem; padding: 0.3rem 0.2rem; border-bottom: 1px solid #f1f5f9; font-size: 0.82rem; }
.ind-dot { width: 9px; height: 9px; border-radius: 2px; flex-shrink: 0; }
.ind-name { color: var(--txt); }
.ind-w { margin-left: auto; font-weight: 600; color: var(--txt); }
.etf-bar-track { height: 0.5rem; background: var(--bg); border-radius: 999px; overflow: hidden; min-width: 80px; }
.etf-bar-fill { height: 100%; background: linear-gradient(90deg, var(--up-soft), var(--up)); border-radius: 999px; }

.score-row { display: flex; align-items: center; gap: 1.2rem; flex-wrap: wrap; }
.score-badge { display: flex; align-items: center; justify-content: center; width: 2.6rem; height: 2.6rem; border-radius: 10px; font-size: 1.3rem; font-weight: 800; flex-shrink: 0; }
.grade-A { color: var(--up); background: var(--up-soft); }
.grade-B { color: #2563eb; background: #dbeafe; }
.grade-C { color: #a16207; background: #fef3c7; }
.grade-D { color: var(--dn); background: var(--dn-soft); }
.grade-F { color: var(--dn); background: var(--dn-soft); }
.score-composite { font-family: var(--font-mono); font-size: 1.6rem; font-weight: 700; color: var(--txt); flex-shrink: 0; }
.score-x { font-size: 0.75rem; color: var(--muted); font-weight: 400; }
.score-bars { flex: 1; min-width: 220px; display: flex; flex-direction: column; gap: 0.4rem; }
.score-bar-item { display: grid; grid-template-columns: 7.5rem 1fr 2rem; align-items: center; gap: 0.5rem; }
.score-bar-label { font-size: 0.72rem; color: var(--muted); }
.score-bar-track { height: 0.4rem; background: var(--bg); border-radius: 999px; overflow: hidden; }
.score-bar-fill { height: 100%; background: linear-gradient(90deg, var(--up-soft), var(--up)); border-radius: 999px; transition: width 0.4s ease; }
.score-bar-value { font-size: 0.74rem; font-weight: 600; color: var(--txt); text-align: right; }

.bt-form { display: flex; align-items: flex-end; gap: 0.75rem; flex-wrap: wrap; margin-bottom: 0.7rem; }
.bt-form > * { min-width: 8rem; }
.stat-k {
  font-size: 0.7rem;
  color: #94a3b8;
}
.stat-v {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.9rem;
  font-weight: 500;
  color: #334155;
}
</style>

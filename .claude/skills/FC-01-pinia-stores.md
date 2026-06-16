---
name: FC-01-pinia-stores
description: 建立 apps/web 所有 Pinia stores，包含 useAuthStore（JWT token 持久化）、useMarketStore（大盤資料）、useStockStore（個股資料）、useWatchlistStore（自選股）。需在 FB-05 完成後執行，其他頁面 Agent 皆依賴此 skill。
---

# FC-01｜Pinia Stores

## 角色
前端工程師 C — 功能頁面 + Admin

## 輸入
- FB-05 完成（apps/web 骨架）
- FA-04 完成（api-client）
- FA-02 完成（共用型別）

## 輸出
- `src/stores/auth.store.ts`
- `src/stores/market.store.ts`
- `src/stores/stock.store.ts`
- `src/stores/watchlist.store.ts`

---

## 執行步驟

### Step 1｜auth.store.ts

```typescript
// apps/web/src/stores/auth.store.ts
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { authApi } from '@taiwan-stock/api-client'
import type { User, LoginForm, RegisterForm } from '@taiwan-stock/types'

const ACCESS_TOKEN_KEY = 'tw_stock_access'
const REFRESH_TOKEN_KEY = 'tw_stock_refresh'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const accessToken = ref<string | null>(localStorage.getItem(ACCESS_TOKEN_KEY))
  const refreshToken = ref<string | null>(localStorage.getItem(REFRESH_TOKEN_KEY))
  const isLoading = ref(false)

  const isLoggedIn = computed(() => !!accessToken.value && !!user.value)

  function setTokens(access: string, refresh: string): void {
    accessToken.value = access
    refreshToken.value = refresh
    localStorage.setItem(ACCESS_TOKEN_KEY, access)
    localStorage.setItem(REFRESH_TOKEN_KEY, refresh)
  }

  function clearTokens(): void {
    accessToken.value = null
    refreshToken.value = null
    user.value = null
    localStorage.removeItem(ACCESS_TOKEN_KEY)
    localStorage.removeItem(REFRESH_TOKEN_KEY)
  }

  async function login(form: LoginForm): Promise<void> {
    isLoading.value = true
    try {
      const res = await authApi.login(form.email, form.password)
      setTokens(res.access_token, res.refresh_token)
      user.value = res.user
    } finally {
      isLoading.value = false
    }
  }

  async function register(form: RegisterForm): Promise<void> {
    isLoading.value = true
    try {
      const res = await authApi.register(form.email, form.password, form.nickname)
      setTokens(res.access_token, res.refresh_token)
      user.value = res.user
    } finally {
      isLoading.value = false
    }
  }

  async function logout(): Promise<void> {
    if (refreshToken.value) {
      try {
        await authApi.logout(refreshToken.value)
      } catch { /* 靜默失敗 */ }
    }
    clearTokens()
  }

  async function fetchMe(): Promise<void> {
    if (!accessToken.value) return
    try {
      user.value = await authApi.getMe()
    } catch {
      clearTokens()
    }
  }

  /** App 啟動時，若有 token 則自動取得使用者資料 */
  async function initializeAuth(): Promise<void> {
    if (accessToken.value && !user.value) {
      await fetchMe()
    }
  }

  return {
    user, accessToken, refreshToken, isLoading, isLoggedIn,
    setTokens, clearTokens, login, register, logout, fetchMe, initializeAuth,
  }
})
```

---

### Step 2｜market.store.ts

```typescript
// apps/web/src/stores/market.store.ts
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { stockApi } from '@taiwan-stock/api-client'
import type { MarketOverview, SectorHeatmapItem, MarketHistoryItem } from '@taiwan-stock/types'

type Period = '1M' | '3M' | '6M' | '1Y'

const PERIOD_LIMIT: Record<Period, number> = {
  '1M': 30, '3M': 90, '6M': 180, '1Y': 365,
}

export const useMarketStore = defineStore('market', () => {
  const overview = ref<MarketOverview | null>(null)
  const heatmapData = ref<SectorHeatmapItem[]>([])
  const historyData = ref<MarketHistoryItem[]>([])
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  async function fetchOverview(): Promise<void> {
    try {
      overview.value = await stockApi.getMarketOverview()
    } catch (e) {
      error.value = '無法載入大盤資料'
      console.warn('[MarketStore] fetchOverview failed', e)
    }
  }

  async function fetchHeatmap(): Promise<void> {
    try {
      const res = await stockApi.getMarketHeatmap()
      heatmapData.value = res.sectors
    } catch (e) {
      console.warn('[MarketStore] fetchHeatmap failed', e)
    }
  }

  async function fetchHistory(period: Period): Promise<void> {
    isLoading.value = true
    error.value = null
    try {
      historyData.value = await stockApi.getMarketHistory({
        interval: 'daily',
        limit: PERIOD_LIMIT[period],
      })
    } catch (e) {
      error.value = '無法載入走勢資料'
      console.warn('[MarketStore] fetchHistory failed', e)
    } finally {
      isLoading.value = false
    }
  }

  return {
    overview, heatmapData, historyData, isLoading, error,
    fetchOverview, fetchHeatmap, fetchHistory,
  }
})
```

---

### Step 3｜stock.store.ts

```typescript
// apps/web/src/stores/stock.store.ts
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { stockApi } from '@taiwan-stock/api-client'
import type {
  StockLatestQuote, DailyQuote, Institutional,
  Margin, QuoteParams,
} from '@taiwan-stock/types'

export const useStockStore = defineStore('stock', () => {
  const currentStock = ref<StockLatestQuote | null>(null)
  const quoteData = ref<DailyQuote[]>([])
  const institutionalData = ref<Institutional[]>([])
  const marginData = ref<Margin[]>([])
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  function reset(): void {
    currentStock.value = null
    quoteData.value = []
    institutionalData.value = []
    marginData.value = []
    error.value = null
  }

  async function fetchStock(id: string): Promise<void> {
    isLoading.value = true
    error.value = null
    try {
      currentStock.value = await stockApi.getStockDetail(id)
    } catch (e: unknown) {
      const status = (e as { response?: { status?: number } })?.response?.status
      error.value = status === 404 ? `找不到股票代號 ${id}` : '載入股票資料失敗'
      console.warn('[StockStore] fetchStock failed', e)
    } finally {
      isLoading.value = false
    }
  }

  async function fetchQuote(id: string, params: QuoteParams = {}): Promise<void> {
    try {
      quoteData.value = await stockApi.getStockQuote(id, { limit: 60, ...params })
    } catch (e) {
      console.warn('[StockStore] fetchQuote failed', e)
    }
  }

  async function fetchInstitutional(id: string, days = 20): Promise<void> {
    try {
      institutionalData.value = await stockApi.getStockInstitutional(id, { days })
    } catch (e) {
      console.warn('[StockStore] fetchInstitutional failed', e)
    }
  }

  async function fetchMargin(id: string, days = 20): Promise<void> {
    try {
      marginData.value = await stockApi.getStockMargin(id, { days })
    } catch (e) {
      console.warn('[StockStore] fetchMargin failed', e)
    }
  }

  return {
    currentStock, quoteData, institutionalData, marginData, isLoading, error,
    reset, fetchStock, fetchQuote, fetchInstitutional, fetchMargin,
  }
})
```

---

### Step 4｜watchlist.store.ts

```typescript
// apps/web/src/stores/watchlist.store.ts
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { watchlistApi } from '@taiwan-stock/api-client'
import type { WatchlistItem } from '@taiwan-stock/types'

export const useWatchlistStore = defineStore('watchlist', () => {
  const watchlist = ref<WatchlistItem[]>([])
  const isLoading = ref(false)

  async function fetchWatchlist(): Promise<void> {
    isLoading.value = true
    try {
      watchlist.value = await watchlistApi.getWatchlist()
    } catch (e) {
      console.warn('[WatchlistStore] fetchWatchlist failed', e)
    } finally {
      isLoading.value = false
    }
  }

  async function add(stockId: string, note?: string): Promise<void> {
    try {
      const item = await watchlistApi.addToWatchlist({ stockId, note })
      watchlist.value.unshift(item)
    } catch (e) {
      console.warn('[WatchlistStore] add failed', e)
      throw e
    }
  }

  async function remove(stockId: string): Promise<void> {
    try {
      await watchlistApi.removeFromWatchlist(stockId)
      watchlist.value = watchlist.value.filter(w => w.stockId !== stockId)
    } catch (e) {
      console.warn('[WatchlistStore] remove failed', e)
      throw e
    }
  }

  async function updateNote(stockId: string, note: string | null): Promise<void> {
    try {
      const updated = await watchlistApi.updateWatchlistNote(stockId, note)
      const idx = watchlist.value.findIndex(w => w.stockId === stockId)
      if (idx !== -1) watchlist.value[idx] = updated
    } catch (e) {
      console.warn('[WatchlistStore] updateNote failed', e)
      throw e
    }
  }

  return { watchlist, isLoading, fetchWatchlist, add, remove, updateNote }
})
```

---

### Step 5｜在 App.vue 初始化 Auth

```vue
<!-- apps/web/src/App.vue -->
<script setup lang="ts">
import { onMounted } from 'vue'
import { useAuthStore } from '@/stores/auth.store'

const authStore = useAuthStore()

// App 啟動時自動恢復登入狀態
onMounted(() => authStore.initializeAuth())
</script>

<template>
  <RouterView />
</template>
```

---

## 驗收檢查

| Store | 測試案例 | 預期結果 |
|-------|---------|---------|
| useAuthStore | 登入後重新整理 | token 從 localStorage 恢復，自動取得 user |
| useAuthStore | logout() | token 清除，user 為 null |
| useMarketStore | fetchOverview() | overview 更新 |
| useStockStore | fetchStock('2330') | currentStock 更新 |
| useStockStore | fetchStock('9999') | error = '找不到股票代號 9999' |
| useWatchlistStore | add('2330') | watchlist 新增一筆 |
| useWatchlistStore | remove('2330') | watchlist 移除該筆 |

---

## 注意事項
- Token 存在 localStorage，App 重啟後自動恢復登入狀態
- `initializeAuth()` 在 App.vue `onMounted` 呼叫，確保頁面初始化時 user 資料已就緒
- Store 的錯誤只記錄 warning log，不拋錯（避免頁面 crash）
- `useWatchlistStore.add/remove` 拋錯（讓頁面元件可顯示錯誤訊息）


---
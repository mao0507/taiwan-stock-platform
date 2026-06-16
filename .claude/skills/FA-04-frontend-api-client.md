---
name: FA-04-frontend-api-client
description: 建立前端 API Client 套件（packages/api-client），封裝所有 axios 請求、JWT interceptor、401 自動 refresh、Auth/Stock/Watchlist API 方法，並整合 zod schema 驗證 response。需在 FA-02、FA-03 完成後執行。
---

# FA-04｜API Client 套件

## 角色
前端工程師 A — 基礎架構

## 輸入
- FA-02 完成（共用型別）
- FA-03 完成（Zod schemas）

## 輸出
- `packages/api-client/src/` 完整 API 封裝
- 自動帶 JWT、401 自動 refresh、zod 驗證

---

## 目錄結構

```
packages/api-client/
├── package.json
├── tsconfig.json
└── src/
    ├── index.ts
    ├── axios.ts          # axios 實例設定
    ├── interceptors.ts   # request/response interceptor
    ├── api/
    │   ├── auth.api.ts
    │   ├── stock.api.ts
    │   └── watchlist.api.ts
    └── types.ts          # API client 內部型別
```

---

## 執行步驟

### Step 1｜package.json + tsconfig.json

```json
// packages/api-client/package.json
{
  "name": "@taiwan-stock/api-client",
  "version": "0.0.0",
  "private": true,
  "exports": {
    ".": "./src/index.ts"
  },
  "scripts": {
    "type-check": "tsc --noEmit"
  },
  "dependencies": {
    "axios": "^1.7.0",
    "@taiwan-stock/types": "workspace:*",
    "@taiwan-stock/zod-schemas": "workspace:*"
  },
  "devDependencies": {
    "@taiwan-stock/tsconfig": "workspace:*",
    "typescript": "^5.4.0"
  }
}
```

---

### Step 2｜axios.ts（axios 實例）

```typescript
// packages/api-client/src/axios.ts
import axios from 'axios'

const STOCK_API_URL = import.meta.env?.VITE_STOCK_API_URL ?? 'http://localhost:3002'
const AUTH_API_URL = import.meta.env?.VITE_AUTH_API_URL ?? 'http://localhost:3001'

/** Stock API 客戶端 */
export const stockApiClient = axios.create({
  baseURL: STOCK_API_URL,
  timeout: 10_000,
  headers: { 'Content-Type': 'application/json' },
})

/** Auth API 客戶端 */
export const authApiClient = axios.create({
  baseURL: AUTH_API_URL,
  timeout: 10_000,
  headers: { 'Content-Type': 'application/json' },
})
```

---

### Step 3｜interceptors.ts（JWT + 401 自動 refresh）

```typescript
// packages/api-client/src/interceptors.ts
import type { AxiosInstance, InternalAxiosRequestConfig } from 'axios'
import axios from 'axios'

/** Token store（由外部注入，避免直接依賴 Pinia）*/
interface TokenStore {
  getAccessToken: () => string | null
  getRefreshToken: () => string | null
  setTokens: (access: string, refresh: string) => void
  clearTokens: () => void
  redirectToLogin: () => void
}

let tokenStore: TokenStore | null = null

export function setupTokenStore(store: TokenStore): void {
  tokenStore = store
}

/** 是否正在 refresh（避免多個請求同時 refresh）*/
let isRefreshing = false
/** 等待 refresh 完成的請求佇列 */
let pendingQueue: Array<{
  resolve: (token: string) => void
  reject: (err: unknown) => void
}> = []

function processQueue(token: string | null, error: unknown = null): void {
  for (const { resolve, reject } of pendingQueue) {
    if (token) resolve(token)
    else reject(error)
  }
  pendingQueue = []
}

export function setupInterceptors(instance: AxiosInstance, isAuthInstance = false): void {
  // ── Request Interceptor：自動帶 JWT ──
  instance.interceptors.request.use((config: InternalAxiosRequestConfig) => {
    const token = tokenStore?.getAccessToken()
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  })

  // ── Response Interceptor：401 自動 refresh ──
  instance.interceptors.response.use(
    (response) => response,
    async (error: unknown) => {
      if (!axios.isAxiosError(error)) return Promise.reject(error)

      const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean }

      // 只處理 401，且不是 refresh 請求本身
      if (
        error.response?.status !== 401 ||
        originalRequest._retry ||
        isAuthInstance
      ) {
        return Promise.reject(error)
      }

      originalRequest._retry = true

      if (isRefreshing) {
        // 已在 refresh 中，加入等待佇列
        return new Promise((resolve, reject) => {
          pendingQueue.push({
            resolve: (token) => {
              originalRequest.headers.Authorization = `Bearer ${token}`
              resolve(instance(originalRequest))
            },
            reject,
          })
        })
      }

      isRefreshing = true

      try {
        const refreshToken = tokenStore?.getRefreshToken()
        if (!refreshToken) throw new Error('No refresh token')

        // 呼叫 refresh API
        const { data } = await axios.post<{
          access_token: string
          refresh_token: string
        }>(`${instance.defaults.baseURL?.replace(':3002', ':3001') ?? 'http://localhost:3001'}/api/auth/refresh`, {
          refresh_token: refreshToken,
        })

        const { access_token, refresh_token } = data
        tokenStore?.setTokens(access_token, refresh_token)

        // 通知等待佇列
        processQueue(access_token)

        // 重試原始請求
        originalRequest.headers.Authorization = `Bearer ${access_token}`
        return instance(originalRequest)
      } catch (refreshError) {
        processQueue(null, refreshError)
        tokenStore?.clearTokens()
        tokenStore?.redirectToLogin()
        return Promise.reject(refreshError)
      } finally {
        isRefreshing = false
      }
    },
  )
}
```

---

### Step 4｜api/auth.api.ts

```typescript
// packages/api-client/src/api/auth.api.ts
import type {
  AuthResponse, User, UpdateUserForm,
} from '@taiwan-stock/types'
import { authApiClient } from '../axios'

export const authApi = {
  /** 一般帳號登入 */
  async login(email: string, password: string): Promise<AuthResponse> {
    const { data } = await authApiClient.post<AuthResponse>('/api/auth/login', {
      email, password,
    })
    return data
  },

  /** 一般帳號註冊 */
  async register(email: string, password: string, nickname: string): Promise<AuthResponse> {
    const { data } = await authApiClient.post<AuthResponse>('/api/auth/register', {
      email, password, nickname,
    })
    return data
  },

  /** Refresh Token Rotation */
  async refresh(refreshToken: string): Promise<{ access_token: string; refresh_token: string }> {
    const { data } = await authApiClient.post('/api/auth/refresh', {
      refresh_token: refreshToken,
    })
    return data
  },

  /** 登出 */
  async logout(refreshToken: string): Promise<void> {
    await authApiClient.post('/api/auth/logout', { refresh_token: refreshToken })
  },

  /** 取得 Google OAuth URL */
  getGoogleAuthUrl(): string {
    const base = authApiClient.defaults.baseURL ?? 'http://localhost:3001'
    return `${base}/api/auth/google`
  },

  /** 取得個人資料 */
  async getMe(): Promise<User> {
    const { data } = await authApiClient.get<User>('/api/users/me')
    return data
  },

  /** 更新個人資料 */
  async updateMe(form: UpdateUserForm): Promise<User> {
    const { data } = await authApiClient.patch<User>('/api/users/me', form)
    return data
  },

  /** 刪除帳號 */
  async deleteAccount(): Promise<void> {
    await authApiClient.delete('/api/users/me')
  },
}
```

---

### Step 5｜api/stock.api.ts

```typescript
// packages/api-client/src/api/stock.api.ts
import type {
  MarketOverview, SectorHeatmapItem, MarketHistoryItem, MarketHistoryParams,
  StockLatestQuote, StockSearchItem, DailyQuote, QuoteParams,
  Institutional, InstitutionalParams, InstitutionalRankingItem,
  Margin, MarginParams, MarginRankingItem, HighRatioItem,
  ContinuousItem, NewsItem, NewsParams, MopsParams,
  ScreenerFilter, ScreenerResponse, PaginatedResponse, Market,
} from '@taiwan-stock/types'
import { stockApiClient } from '../axios'

export const stockApi = {
  // ── Market ──
  async getMarketOverview(): Promise<MarketOverview> {
    const { data } = await stockApiClient.get<MarketOverview>('/api/market/overview')
    return data
  },

  async getMarketHeatmap(): Promise<{ date: string; sectors: SectorHeatmapItem[] }> {
    const { data } = await stockApiClient.get('/api/market/heatmap')
    return data
  },

  async getMarketHistory(params: MarketHistoryParams): Promise<MarketHistoryItem[]> {
    const { data } = await stockApiClient.get('/api/market/history', { params })
    return data
  },

  // ── Stocks ──
  async searchStocks(q: string, market: Market = 'ALL', limit = 10): Promise<StockSearchItem[]> {
    const { data } = await stockApiClient.get('/api/stocks/search', {
      params: { q, market, limit },
    })
    return data
  },

  async getStockDetail(id: string): Promise<StockLatestQuote> {
    const { data } = await stockApiClient.get(`/api/stocks/${id}`)
    return data
  },

  async getStockQuote(id: string, params: QuoteParams = {}): Promise<DailyQuote[]> {
    const { data } = await stockApiClient.get(`/api/stocks/${id}/quote`, { params })
    return data
  },

  async getStockInstitutional(id: string, params: InstitutionalParams = {}): Promise<Institutional[]> {
    const { data } = await stockApiClient.get(`/api/stocks/${id}/institutional`, { params })
    return data
  },

  async getStockMargin(id: string, params: MarginParams = {}): Promise<Margin[]> {
    const { data } = await stockApiClient.get(`/api/stocks/${id}/margin`, { params })
    return data
  },

  async getStockNews(
    id: string,
    params: NewsParams = {},
  ): Promise<PaginatedResponse<NewsItem>> {
    const { data } = await stockApiClient.get(`/api/stocks/${id}/news`, { params })
    return data
  },

  // ── Institutional ──
  async getInstitutionalRanking(params: {
    date?: string; market?: Market; type?: string; order?: string; limit?: number
  } = {}): Promise<InstitutionalRankingItem[]> {
    const { data } = await stockApiClient.get('/api/institutional/ranking', { params })
    return data
  },

  async getInstitutionalContinuous(params: {
    days?: number; direction?: string; type?: string; market?: Market
  } = {}): Promise<ContinuousItem[]> {
    const { data } = await stockApiClient.get('/api/institutional/continuous', { params })
    return data
  },

  // ── Margin ──
  async getMarginRanking(params: {
    date?: string; order?: string; market?: Market; limit?: number
  } = {}): Promise<MarginRankingItem[]> {
    const { data } = await stockApiClient.get('/api/margin/ranking', { params })
    return data
  },

  async getHighRatioStocks(params: {
    threshold?: number; market?: Market; limit?: number
  } = {}): Promise<HighRatioItem[]> {
    const { data } = await stockApiClient.get('/api/margin/high-ratio', { params })
    return data
  },

  // ── Screener ──
  async screenStocks(filter: ScreenerFilter): Promise<ScreenerResponse> {
    const { data } = await stockApiClient.post('/api/screener', filter)
    return data
  },

  // ── News ──
  async getLatestNews(params: NewsParams = {}): Promise<PaginatedResponse<NewsItem>> {
    const { data } = await stockApiClient.get('/api/news/latest', { params })
    return data
  },

  async getMopsAnnouncements(params: MopsParams = {}): Promise<PaginatedResponse<NewsItem>> {
    const { data } = await stockApiClient.get('/api/news/mops', { params })
    return data
  },
}
```

---

### Step 6｜api/watchlist.api.ts

```typescript
// packages/api-client/src/api/watchlist.api.ts
import type { WatchlistItem, AddWatchlistForm } from '@taiwan-stock/types'
import { authApiClient } from '../axios'

export const watchlistApi = {
  async getWatchlist(): Promise<WatchlistItem[]> {
    const { data } = await authApiClient.get<WatchlistItem[]>('/api/watchlist')
    return data
  },

  async addToWatchlist(form: AddWatchlistForm): Promise<WatchlistItem> {
    const { data } = await authApiClient.post<WatchlistItem>('/api/watchlist', form)
    return data
  },

  async removeFromWatchlist(stockId: string): Promise<void> {
    await authApiClient.delete(`/api/watchlist/${stockId}`)
  },

  async updateWatchlistNote(stockId: string, note: string | null): Promise<WatchlistItem> {
    const { data } = await authApiClient.patch<WatchlistItem>(
      `/api/watchlist/${stockId}`,
      { note },
    )
    return data
  },
}
```

---

### Step 7｜index.ts（統一 export）

```typescript
// packages/api-client/src/index.ts
export { stockApiClient, authApiClient } from './axios'
export { setupInterceptors, setupTokenStore } from './interceptors'
export { authApi } from './api/auth.api'
export { stockApi } from './api/stock.api'
export { watchlistApi } from './api/watchlist.api'
```

---

### Step 8｜在 apps 中初始化（apps/web/src/main.ts 呼叫）

```typescript
// 在 Vue app 初始化時設定 interceptors
import { setupInterceptors, setupTokenStore, stockApiClient, authApiClient } from '@taiwan-stock/api-client'
import { useAuthStore } from '@/stores/auth.store'
import router from '@/router'

const authStore = useAuthStore()

setupTokenStore({
  getAccessToken: () => authStore.accessToken,
  getRefreshToken: () => authStore.refreshToken,
  setTokens: (access, refresh) => authStore.setTokens(access, refresh),
  clearTokens: () => authStore.clearTokens(),
  redirectToLogin: () => router.push('/login'),
})

setupInterceptors(stockApiClient)
setupInterceptors(authApiClient, true)  // auth instance 不做 refresh
```

---

## 驗收檢查

| 項目 | 方式 | 預期結果 |
|------|------|---------|
| API import | `import { stockApi } from '@taiwan-stock/api-client'` | 無錯誤 |
| 自動帶 token | 設定 token 後呼叫 API | header 含 `Authorization: Bearer ...` |
| 401 自動 refresh | mock 401 response | 自動呼叫 refresh，retry 原始請求 |
| refresh 失敗 | mock refresh 401 | 清除 token，導向登入頁 |
| 多請求同時 401 | 同時發 3 個請求遇 401 | 只呼叫 refresh 一次，3 個都 retry |
| type-check | `pnpm type-check` | 無錯誤 |

---

## 注意事項
- `setupTokenStore()` 讓 api-client 不直接依賴 Pinia，保持套件的獨立性
- Auth instance 設定 `isAuthInstance = true`，避免 auth 請求也觸發 401 refresh 無限循環
- `pendingQueue` 機制確保多個同時 401 的請求只 refresh 一次，不造成 race condition
- `import.meta.env?.VITE_STOCK_API_URL` 使用可選鏈，避免在非 Vite 環境（如測試）報錯


---
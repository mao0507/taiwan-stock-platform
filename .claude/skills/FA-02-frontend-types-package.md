---
name: FA-02-frontend-types-package
description: 建立前端共用 TypeScript 型別套件（packages/types）。定義 Stock、DailyQuote、MarketOverview、Institutional、Margin、User、WatchlistItem、NewsItem、ApiResponse<T>、PaginatedResponse<T> 等所有共用型別。需在 FA-01 完成後執行。
---

# FA-02｜共用型別套件

## 角色
前端工程師 A — 基礎架構

## 輸入
- FA-01 完成（Monorepo 骨架）
- Stock API / Auth API Swagger 文件（確認欄位名稱）

## 輸出
- `packages/types/src/` 完整型別定義
- 所有型別從 `@taiwan-stock/types` 可直接 import

---

## 目錄結構

```
packages/types/
├── package.json
├── tsconfig.json
└── src/
    ├── index.ts          # 統一 export
    ├── stock.types.ts    # 股票行情相關
    ├── market.types.ts   # 大盤相關
    ├── user.types.ts     # 使用者相關
    ├── news.types.ts     # 新聞相關
    ├── screener.types.ts # 選股篩選器
    └── api.types.ts      # API Response 通用型別
```

---

## 執行步驟

### Step 1｜package.json + tsconfig.json

```json
// packages/types/package.json
{
  "name": "@taiwan-stock/types",
  "version": "0.0.0",
  "private": true,
  "exports": {
    ".": "./src/index.ts"
  },
  "scripts": {
    "type-check": "tsc --noEmit"
  },
  "devDependencies": {
    "@taiwan-stock/tsconfig": "workspace:*",
    "typescript": "^5.4.0"
  }
}
```

```json
// packages/types/tsconfig.json
{
  "extends": "@taiwan-stock/tsconfig/base",
  "include": ["src/**/*"],
  "exclude": ["node_modules"]
}
```

---

### Step 2｜api.types.ts（通用 API 型別）

```typescript
// packages/types/src/api.types.ts

/** 標準 API 成功回應包裝 */
export interface ApiResponse<T> {
  success: true
  data: T
  timestamp: string
}

/** 標準 API 錯誤回應 */
export interface ApiErrorResponse {
  success: false
  error: {
    code: string
    message: string
    details?: string[]
  }
  timestamp: string
  path: string
}

/** 分頁回應 */
export interface PaginatedResponse<T> {
  items: T[]
  page: number
  limit: number
  total: number
  totalPages: number
}

/** 分頁請求參數 */
export interface PaginationParams {
  page?: number
  limit?: number
}

/** 市場別 */
export type Market = 'TWSE' | 'TPEX' | 'ALL'
```

---

### Step 3｜market.types.ts（大盤相關）

```typescript
// packages/types/src/market.types.ts

/** 大盤總覽 */
export interface MarketOverview {
  date: string
  taiexClose: number
  taiexChange: number
  taiexChangePct: number
  totalValue: number
  totalVolume: number
  upCount: number
  downCount: number
  flatCount: number
  limitUpCount: number
  limitDownCount: number
}

/** 類股熱力圖項目 */
export interface SectorHeatmapItem {
  sectorName: string
  changePct: number
  value: number
  volume: number
}

/** 大盤歷史走勢 */
export interface MarketHistoryItem {
  date: string
  close: number
  change: number
  changePct: number
  totalValue: number
}

/** 大盤歷史走勢查詢參數 */
export interface MarketHistoryParams {
  from?: string
  to?: string
  interval?: 'daily' | 'weekly' | 'monthly'
  limit?: number
}
```

---

### Step 4｜stock.types.ts（個股行情相關）

```typescript
// packages/types/src/stock.types.ts
import type { Market } from './api.types'

/** 股票基本資料 */
export interface Stock {
  id: string
  name: string
  market: Market
  sector: string | null
  isActive: boolean
}

/** 個股最新報價摘要 */
export interface StockLatestQuote extends Stock {
  latestQuote: DailyQuote | null
}

/** 日 K 線資料（TradingView 相容格式） */
export interface DailyQuote {
  date: string
  open: number
  high: number
  low: number
  close: number
  volume: number
  changePct: number | null
}

/** 三大法人資料 */
export interface Institutional {
  date: string
  foreignNet: number
  trustNet: number
  dealerNet: number
  totalNet: number
}

/** 三大法人買賣超排行 */
export interface InstitutionalRankingItem {
  stockId: string
  stockName: string
  market: string
  buyAmount: number
  sellAmount: number
  netAmount: number
}

/** 連買/連賣結果 */
export interface ContinuousItem {
  stockId: string
  stockName: string
  continuousDays: number
  totalNet: number
  latestClose: number
}

/** 融資融券資料 */
export interface Margin {
  date: string
  marginBalance: number
  marginChange: number
  shortBalance: number
  shortChange: number
  ratio: number | null
}

/** 融資增減排行 */
export interface MarginRankingItem {
  stockId: string
  stockName: string
  market: string
  marginBalance: number
  marginChange: number
  marginChangeRate: number
  latestClose: number
}

/** 高券資比 */
export interface HighRatioItem {
  stockId: string
  stockName: string
  market: string
  marginBalance: number
  shortBalance: number
  ratio: number
  latestClose: number
}

/** 個股搜尋結果 */
export interface StockSearchItem {
  id: string
  name: string
  market: string
  sector: string | null
}

/** K 線查詢參數 */
export interface QuoteParams {
  interval?: 'daily' | 'weekly' | 'monthly'
  from?: string
  to?: string
  limit?: number
}

/** 法人查詢參數 */
export interface InstitutionalParams {
  days?: number
}

/** 融資券查詢參數 */
export interface MarginParams {
  days?: number
}
```

---

### Step 5｜user.types.ts（使用者相關）

```typescript
// packages/types/src/user.types.ts

/** 帳號登入方式 */
export type AuthProvider = 'local' | 'google' | 'both'

/** 使用者資料 */
export interface User {
  id: string
  email: string
  nickname: string
  avatarUrl: string | null
  authProvider: AuthProvider
  createdAt: string
}

/** 自選股項目 */
export interface WatchlistItem {
  id: string
  stockId: string
  note: string | null
  addedAt: string
}

/** JWT Token pair */
export interface AuthTokens {
  access_token: string
  refresh_token: string
}

/** 登入/註冊回應 */
export interface AuthResponse extends AuthTokens {
  user: User
}

/** 登入表單資料 */
export interface LoginForm {
  email: string
  password: string
}

/** 註冊表單資料 */
export interface RegisterForm {
  email: string
  password: string
  nickname: string
}

/** 更新使用者資料 */
export interface UpdateUserForm {
  nickname?: string
  currentPassword?: string
  newPassword?: string
}

/** 新增自選股 */
export interface AddWatchlistForm {
  stockId: string
  note?: string
}
```

---

### Step 6｜news.types.ts（新聞相關）

```typescript
// packages/types/src/news.types.ts

/** 新聞來源 */
export type NewsSource = 'mops' | 'cnyes' | 'yahoo' | 'moneydj' | 'twse'

/** 新聞類型 */
export type NewsCategory =
  | 'major_announcement'
  | 'market_news'
  | 'analyst'
  | 'official'

/** 新聞項目 */
export interface NewsItem {
  id: string
  title: string
  summary: string | null
  source: NewsSource
  url: string
  publishedAt: string
  category: NewsCategory
}

/** 新聞查詢參數 */
export interface NewsParams {
  page?: number
  limit?: number
  source?: NewsSource
  category?: NewsCategory
}

/** MOPS 查詢參數 */
export interface MopsParams {
  from?: string
  to?: string
  stockId?: string
  page?: number
  limit?: number
}

/** 新聞來源顯示設定 */
export const NEWS_SOURCE_LABEL: Record<NewsSource, string> = {
  mops: 'MOPS',
  cnyes: '鉅亨網',
  yahoo: 'Yahoo股市',
  moneydj: 'MoneyDJ',
  twse: '證交所',
} as const

/** 新聞類型顯示設定 */
export const NEWS_CATEGORY_LABEL: Record<NewsCategory, string> = {
  major_announcement: '重大訊息',
  market_news: '市場新聞',
  analyst: '法說會',
  official: '官方公告',
} as const

/** 新聞類型顏色設定 */
export const NEWS_CATEGORY_COLOR: Record<NewsCategory, { bg: string; text: string }> = {
  major_announcement: { bg: '#EFF6FF', text: '#1A6CF5' },
  market_news: { bg: '#F5F6F8', text: '#474C56' },
  analyst: { bg: '#F5F3FF', text: '#7C3AED' },
  official: { bg: '#F0FDF4', text: '#059669' },
} as const
```

---

### Step 7｜screener.types.ts（選股篩選器）

```typescript
// packages/types/src/screener.types.ts
import type { Market } from './api.types'

/** 選股篩選條件 */
export interface ScreenerFilter {
  priceMin?: number
  priceMax?: number
  changeMin?: number
  changeMax?: number
  volumeMin?: number
  foreignNetMin?: number
  trustNetMin?: number
  marginChangeMin?: number
  market?: Market
  sector?: string
}

/** 選股結果 */
export interface ScreenerResult {
  stockId: string
  stockName: string
  market: string
  sector: string | null
  close: number
  changePct: number | null
  volume: number
  foreignNet: number | null
  marginChange: number | null
}

/** 選股回應 */
export interface ScreenerResponse {
  total: number
  items: ScreenerResult[]
}
```

---

### Step 8｜index.ts（統一 export）

```typescript
// packages/types/src/index.ts
export type * from './api.types'
export type * from './market.types'
export type * from './stock.types'
export type * from './user.types'
export type * from './news.types'
export type * from './screener.types'

// 常數（非型別）
export {
  NEWS_SOURCE_LABEL,
  NEWS_CATEGORY_LABEL,
  NEWS_CATEGORY_COLOR,
} from './news.types'
```

---

## 驗收檢查

| 項目 | 方式 | 預期結果 |
|------|------|---------|
| 型別 import | `import type { Stock } from '@taiwan-stock/types'` | 無錯誤 |
| 型別完整性 | `pnpm type-check` | 無 TS 錯誤 |
| 常數可用 | `import { NEWS_SOURCE_LABEL } from '@taiwan-stock/types'` | 正確取得 label |
| 無循環依賴 | 查看各檔案 import | 無循環引用 |

---

## 注意事項
- 所有型別使用 `interface` 而非 `type`（除 union type 外），利於擴展
- `export type *` 確保只 export 型別，不包含 runtime 值（常數需單獨 export）
- 欄位命名使用 camelCase，與 API 回傳的 camelCase 一致
- `DailyQuote.date` 使用 `string` 而非 `Date`，避免時區轉換問題
- 此套件不依賴任何其他 packages/ 套件，避免循環依賴


---
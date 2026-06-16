# 台股盤後資料收集站 — 前端 A Agent Skill 文件

> 涵蓋 FA-01~FA-07（Monorepo 基礎架構）

---


---

---
name: FA-01-frontend-monorepo-init
description: 初始化前端 Monorepo 基礎建設，包含 pnpm workspace、Turborepo、共用 tsconfig/eslint/tailwind 設定、apps/ 與 packages/ 目錄結構。當需要建立前端 Monorepo 骨架時使用此 skill。此為所有前端 Agent 的前置條件。
---

# FA-01｜Frontend Monorepo 初始化

## 角色
前端工程師 A — 基礎架構

## 輸入
- 無（獨立建立）

## 輸出
- pnpm workspace + Turborepo 完整骨架
- 共用 tsconfig、eslint、tailwind 設定套件
- `pnpm dev` 從根目錄可啟動所有服務

---

## 目錄結構

```
frontend-monorepo/
├── apps/
│   ├── web/                    # 主站（Vue3）
│   └── admin/                  # 後台管理（Vue3）
├── packages/
│   ├── types/                  # 共用 TypeScript 型別
│   ├── zod-schemas/            # Zod 驗證 Schema
│   ├── api-client/             # API 請求封裝
│   ├── ui/                     # 共用 UI 元件
│   └── charts/                 # 圖表元件
├── configs/
│   ├── tsconfig/               # 共用 tsconfig
│   ├── eslint-config/          # 共用 ESLint
│   └── tailwind-config/        # 共用 Tailwind
├── package.json
├── pnpm-workspace.yaml
└── turbo.json
```

---

## 執行步驟

### Step 1｜初始化根目錄

```bash
mkdir frontend-monorepo && cd frontend-monorepo
pnpm init
```

根目錄 `package.json`：
```json
{
  "name": "taiwan-stock-frontend",
  "private": true,
  "scripts": {
    "dev": "turbo dev",
    "build": "turbo build",
    "lint": "turbo lint",
    "type-check": "turbo type-check",
    "clean": "turbo clean && rm -rf node_modules"
  },
  "devDependencies": {
    "turbo": "^2.0.0",
    "typescript": "^5.4.0"
  },
  "engines": {
    "node": ">=20.0.0",
    "pnpm": ">=9.0.0"
  }
}
```

---

### Step 2｜pnpm-workspace.yaml

```yaml
packages:
  - "apps/*"
  - "packages/*"
  - "configs/*"
```

---

### Step 3｜turbo.json

```json
{
  "$schema": "https://turbo.build/schema.json",
  "ui": "tui",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "inputs": ["src/**", "*.ts", "*.json", "!node_modules/**"],
      "outputs": ["dist/**", ".nuxt/**"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    },
    "lint": {
      "outputs": []
    },
    "type-check": {
      "dependsOn": ["^build"],
      "outputs": []
    },
    "clean": {
      "cache": false
    }
  }
}
```

---

### Step 4｜configs/tsconfig/

```bash
mkdir -p configs/tsconfig
```

`configs/tsconfig/package.json`：
```json
{
  "name": "@taiwan-stock/tsconfig",
  "version": "0.0.0",
  "private": true,
  "exports": {
    "./base": "./base.json",
    "./vue": "./vue.json"
  }
}
```

`configs/tsconfig/base.json`：
```json
{
  "$schema": "https://json.schemastore.org/tsconfig",
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "allowImportingTsExtensions": true,
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true
  }
}
```

`configs/tsconfig/vue.json`：
```json
{
  "$schema": "https://json.schemastore.org/tsconfig",
  "extends": "./base.json",
  "compilerOptions": {
    "jsx": "preserve",
    "jsxImportSource": "vue",
    "verbatimModuleSyntax": true
  }
}
```

---

### Step 5｜configs/eslint-config/

```bash
mkdir -p configs/eslint-config
```

`configs/eslint-config/package.json`：
```json
{
  "name": "@taiwan-stock/eslint-config",
  "version": "0.0.0",
  "private": true,
  "main": "./vue.js",
  "exports": {
    "./vue": "./vue.js",
    "./base": "./base.js"
  },
  "dependencies": {
    "@typescript-eslint/eslint-plugin": "^7.0.0",
    "@typescript-eslint/parser": "^7.0.0",
    "eslint-plugin-vue": "^9.0.0",
    "vue-eslint-parser": "^9.0.0"
  }
}
```

`configs/eslint-config/base.js`：
```js
/** @type {import('eslint').Linter.Config} */
module.exports = {
  parser: '@typescript-eslint/parser',
  plugins: ['@typescript-eslint'],
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended-type-checked',
  ],
  rules: {
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    '@typescript-eslint/no-explicit-any': 'warn',
    '@typescript-eslint/consistent-type-imports': 'error',
    'no-console': ['warn', { allow: ['warn', 'error'] }],
  },
};
```

`configs/eslint-config/vue.js`：
```js
/** @type {import('eslint').Linter.Config} */
module.exports = {
  parser: 'vue-eslint-parser',
  parserOptions: {
    parser: '@typescript-eslint/parser',
    extraFileExtensions: ['.vue'],
  },
  extends: [
    './base.js',
    'plugin:vue/vue3-recommended',
  ],
  rules: {
    'vue/component-api-style': ['error', ['script-setup']],
    'vue/define-macros-order': ['error', {
      order: ['defineOptions', 'defineProps', 'defineEmits', 'defineSlots'],
    }],
    'vue/block-lang': ['error', { script: { lang: 'ts' } }],
    'vue/no-unused-vars': 'error',
    'vue/multi-word-component-names': 'off',
  },
};
```

---

### Step 6｜configs/tailwind-config/

```bash
mkdir -p configs/tailwind-config
pnpm add -D tailwindcss autoprefixer -w
```

`configs/tailwind-config/package.json`：
```json
{
  "name": "@taiwan-stock/tailwind-config",
  "version": "0.0.0",
  "private": true,
  "main": "./tailwind.config.ts",
  "exports": {
    ".": "./tailwind.config.ts"
  }
}
```

`configs/tailwind-config/tailwind.config.ts`：
```typescript
import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    // 涵蓋所有 apps 與 packages 的 Vue 檔案
    '../../apps/*/src/**/*.{vue,ts}',
    '../../packages/*/src/**/*.{vue,ts}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // 台股漲跌色系（台灣習慣：紅漲綠跌）
        up: {
          DEFAULT: '#E84747',
          soft: 'rgba(232, 71, 71, 0.09)',
          mid: 'rgba(232, 71, 71, 0.18)',
        },
        down: {
          DEFAULT: '#1FA99E',
          soft: 'rgba(31, 169, 158, 0.09)',
          mid: 'rgba(31, 169, 158, 0.18)',
        },
        // 語意色
        brand: {
          blue: '#1A6CF5',
          amber: '#D97706',
          purple: '#7C3AED',
          green: '#059669',
        },
      },
      fontFamily: {
        sans: ['Noto Sans TC', 'sans-serif'],
        mono: ['DM Mono', 'monospace'],
        display: ['Syne', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

export default config
```

---

### Step 7｜建立 apps/ 與 packages/ 目錄骨架

```bash
# packages 目錄（空套件，後續各 Agent 填入內容）
for pkg in types zod-schemas api-client ui charts; do
  mkdir -p packages/$pkg/src
  cat > packages/$pkg/package.json << EOF
{
  "name": "@taiwan-stock/$pkg",
  "version": "0.0.0",
  "private": true,
  "main": "./src/index.ts",
  "exports": {
    ".": "./src/index.ts"
  }
}
EOF
  touch packages/$pkg/src/index.ts
done

# apps 目錄（空目錄，後續各 Agent 建立 Vite 專案）
mkdir -p apps/web apps/admin
```

---

### Step 8｜安裝根目錄依賴並驗證

```bash
pnpm install

# 驗證 workspace 連結
pnpm ls --recursive --depth=0
```

---

### Step 9｜.gitignore

```
node_modules/
dist/
.turbo/
*.local
.env
.DS_Store
coverage/
```

---

### Step 10｜.nvmrc

```
20
```

---

## 驗收檢查

| 項目 | 指令 | 預期結果 |
|------|------|---------|
| workspace 結構 | `pnpm ls --recursive` | 顯示所有套件 |
| turbo 可用 | `pnpm turbo --version` | 顯示版本號 |
| tsconfig 可引用 | 在任一子套件 `extends: "@taiwan-stock/tsconfig/vue"` | 無錯誤 |
| eslint 可引用 | 在任一子套件 extend eslint-config | 無錯誤 |
| tailwind 可引用 | 在 apps 中 import tailwind.config | 無錯誤 |

---

## 注意事項
- 根目錄 `package.json` 的 `private: true` 防止意外發佈
- `pnpm-workspace.yaml` 的 `configs/*` 讓共用設定套件可被 workspace 解析
- `tailwind.config.ts` 的 `content` 路徑使用相對路徑（`../../`），各 app 繼承時注意路徑差異
- 此 Agent 完成後，FA-02 ~ FA-07、FB-01 ~ FB-08、FC-01 ~ FC-09 才能開始


---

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

---
name: FA-03-frontend-zod-schemas
description: 建立前端 Zod 驗證 Schema 套件（packages/zod-schemas）。定義 loginSchema、registerSchema、quoteSchema、newsSchema、screenerFilterSchema 等所有表單與 API response 驗證 schema，並用 z.infer<> 推導 TypeScript 型別。需在 FA-02 完成後執行。
---

# FA-03｜Zod Schema 套件

## 角色
前端工程師 A — 基礎架構

## 輸入
- FA-01 完成（Monorepo 骨架）
- FA-02 完成（共用型別，確認欄位定義）

## 輸出
- `packages/zod-schemas/src/` 所有 schema
- 從 schema 推導的 TypeScript 型別（`z.infer<>`）

---

## 目錄結構

```
packages/zod-schemas/
├── package.json
├── tsconfig.json
└── src/
    ├── index.ts
    ├── auth.schema.ts      # 認證相關
    ├── stock.schema.ts     # 行情資料驗證
    ├── news.schema.ts      # 新聞資料驗證
    ├── screener.schema.ts  # 選股條件驗證
    └── api.schema.ts       # API Response 通用驗證
```

---

## 執行步驟

### Step 1｜package.json + tsconfig.json

```json
// packages/zod-schemas/package.json
{
  "name": "@taiwan-stock/zod-schemas",
  "version": "0.0.0",
  "private": true,
  "exports": {
    ".": "./src/index.ts"
  },
  "scripts": {
    "type-check": "tsc --noEmit"
  },
  "dependencies": {
    "zod": "^3.23.0"
  },
  "devDependencies": {
    "@taiwan-stock/tsconfig": "workspace:*",
    "typescript": "^5.4.0"
  }
}
```

```json
// packages/zod-schemas/tsconfig.json
{
  "extends": "@taiwan-stock/tsconfig/base",
  "include": ["src/**/*"],
  "exclude": ["node_modules"]
}
```

---

### Step 2｜auth.schema.ts

```typescript
// packages/zod-schemas/src/auth.schema.ts
import { z } from 'zod'

/** 密碼強度規則（對應後端 IsStrongPassword）*/
const strongPassword = z
  .string()
  .min(8, '密碼至少 8 個字元')
  .regex(/[A-Z]/, '密碼需含大寫字母')
  .regex(/[a-z]/, '密碼需含小寫字母')
  .regex(/[0-9]/, '密碼需含數字')

/** 登入 Schema */
export const loginSchema = z.object({
  email: z.string().email('請輸入有效的電子郵件'),
  password: z.string().min(1, '請輸入密碼'),
})

/** 一般帳號註冊 Schema */
export const registerSchema = z
  .object({
    email: z.string().email('請輸入有效的電子郵件'),
    password: strongPassword,
    confirmPassword: z.string(),
    nickname: z
      .string()
      .min(2, '暱稱至少 2 個字元')
      .max(20, '暱稱最多 20 個字元'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: '兩次輸入的密碼不一致',
    path: ['confirmPassword'],
  })

/** 更新個人資料 Schema */
export const updateUserSchema = z
  .object({
    nickname: z
      .string()
      .min(2, '暱稱至少 2 個字元')
      .max(20, '暱稱最多 20 個字元')
      .optional(),
    currentPassword: z.string().optional(),
    newPassword: strongPassword.optional(),
  })
  .refine(
    (data) => {
      // 如果要更新密碼，必須提供舊密碼
      if (data.newPassword && !data.currentPassword) return false
      return true
    },
    { message: '請提供目前的密碼', path: ['currentPassword'] },
  )

/** 新增自選股 Schema */
export const addWatchlistSchema = z.object({
  stockId: z
    .string()
    .min(4, '股票代號格式不正確')
    .max(6, '股票代號格式不正確')
    .regex(/^\d+$/, '股票代號須為數字'),
  note: z.string().max(200, '備註最多 200 字').optional(),
})

/** 從 schema 推導型別 */
export type LoginFormData = z.infer<typeof loginSchema>
export type RegisterFormData = z.infer<typeof registerSchema>
export type UpdateUserFormData = z.infer<typeof updateUserSchema>
export type AddWatchlistFormData = z.infer<typeof addWatchlistSchema>
```

---

### Step 3｜stock.schema.ts

```typescript
// packages/zod-schemas/src/stock.schema.ts
import { z } from 'zod'

/** K 線單筆資料 */
export const dailyQuoteItemSchema = z.object({
  date: z.string(),
  open: z.number(),
  high: z.number(),
  low: z.number(),
  close: z.number(),
  volume: z.number(),
  changePct: z.number().nullable(),
})

/** K 線陣列 */
export const dailyQuoteSchema = z.array(dailyQuoteItemSchema)

/** 大盤總覽 */
export const marketOverviewSchema = z.object({
  date: z.string(),
  taiexClose: z.number(),
  taiexChange: z.number(),
  taiexChangePct: z.number(),
  totalValue: z.number(),
  totalVolume: z.number(),
  upCount: z.number().int(),
  downCount: z.number().int(),
  flatCount: z.number().int(),
  limitUpCount: z.number().int(),
  limitDownCount: z.number().int(),
})

/** 類股熱力圖 */
export const heatmapItemSchema = z.object({
  sectorName: z.string(),
  changePct: z.number(),
  value: z.number(),
  volume: z.number(),
})

/** 三大法人資料 */
export const institutionalItemSchema = z.object({
  date: z.string(),
  foreignNet: z.number(),
  trustNet: z.number(),
  dealerNet: z.number(),
  totalNet: z.number(),
})

/** 融資融券資料 */
export const marginItemSchema = z.object({
  date: z.string(),
  marginBalance: z.number(),
  marginChange: z.number(),
  shortBalance: z.number(),
  shortChange: z.number(),
  ratio: z.number().nullable(),
})

/** 股票搜尋結果 */
export const stockSearchItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  market: z.enum(['TWSE', 'TPEX']),
  sector: z.string().nullable(),
})

export type DailyQuoteItem = z.infer<typeof dailyQuoteItemSchema>
export type MarketOverviewData = z.infer<typeof marketOverviewSchema>
export type HeatmapItem = z.infer<typeof heatmapItemSchema>
export type InstitutionalItem = z.infer<typeof institutionalItemSchema>
export type MarginItem = z.infer<typeof marginItemSchema>
```

---

### Step 4｜news.schema.ts

```typescript
// packages/zod-schemas/src/news.schema.ts
import { z } from 'zod'

const newsSourceEnum = z.enum(['mops', 'cnyes', 'yahoo', 'moneydj', 'twse'])
const newsCategoryEnum = z.enum([
  'major_announcement',
  'market_news',
  'analyst',
  'official',
])

/** 單則新聞 */
export const newsItemSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1),
  summary: z.string().nullable(),
  source: newsSourceEnum,
  url: z.string().url(),
  publishedAt: z.string().datetime({ offset: true }),
  category: newsCategoryEnum,
})

/** 新聞分頁回應 */
export const newsPaginatedSchema = z.object({
  items: z.array(newsItemSchema),
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  total: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
})

/** 新聞查詢參數驗證 */
export const newsQuerySchema = z.object({
  page: z.number().int().positive().optional(),
  limit: z.number().int().min(1).max(50).optional(),
  source: newsSourceEnum.optional(),
  category: newsCategoryEnum.optional(),
})

export type NewsItemData = z.infer<typeof newsItemSchema>
export type NewsPaginatedData = z.infer<typeof newsPaginatedSchema>
```

---

### Step 5｜screener.schema.ts

```typescript
// packages/zod-schemas/src/screener.schema.ts
import { z } from 'zod'

/** 選股篩選條件（含跨欄位驗證）*/
export const screenerFilterSchema = z
  .object({
    priceMin: z.number().min(0).optional(),
    priceMax: z.number().min(0).optional(),
    changeMin: z.number().min(-100).max(100).optional(),
    changeMax: z.number().min(-100).max(100).optional(),
    volumeMin: z.number().min(0).optional(),
    foreignNetMin: z.number().optional(),
    trustNetMin: z.number().optional(),
    marginChangeMin: z.number().optional(),
    market: z.enum(['TWSE', 'TPEX', 'ALL']).optional(),
    sector: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.priceMin !== undefined && data.priceMax !== undefined) {
        return data.priceMin <= data.priceMax
      }
      return true
    },
    { message: '股價下限不能大於上限', path: ['priceMax'] },
  )
  .refine(
    (data) => {
      if (data.changeMin !== undefined && data.changeMax !== undefined) {
        return data.changeMin <= data.changeMax
      }
      return true
    },
    { message: '漲跌幅下限不能大於上限', path: ['changeMax'] },
  )

/** 選股結果 */
export const screenerResultItemSchema = z.object({
  stockId: z.string(),
  stockName: z.string(),
  market: z.string(),
  sector: z.string().nullable(),
  close: z.number(),
  changePct: z.number().nullable(),
  volume: z.number(),
  foreignNet: z.number().nullable(),
  marginChange: z.number().nullable(),
})

export const screenerResponseSchema = z.object({
  total: z.number(),
  items: z.array(screenerResultItemSchema),
})

export type ScreenerFilterData = z.infer<typeof screenerFilterSchema>
export type ScreenerResultItem = z.infer<typeof screenerResultItemSchema>
```

---

### Step 6｜api.schema.ts（通用 API Response 驗證）

```typescript
// packages/zod-schemas/src/api.schema.ts
import { z, type ZodTypeAny } from 'zod'

/**
 * 建立 API 成功回應的 schema 包裝
 * 用法：apiResponseSchema(marketOverviewSchema)
 */
export function apiResponseSchema<T extends ZodTypeAny>(dataSchema: T) {
  return z.object({
    success: z.literal(true),
    data: dataSchema,
    timestamp: z.string(),
  })
}

/**
 * 建立分頁回應的 schema 包裝
 * 用法：paginatedResponseSchema(newsItemSchema)
 */
export function paginatedResponseSchema<T extends ZodTypeAny>(itemSchema: T) {
  return z.object({
    items: z.array(itemSchema),
    page: z.number().int().positive(),
    limit: z.number().int().positive(),
    total: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
  })
}

/** 通用錯誤回應 */
export const apiErrorSchema = z.object({
  success: z.literal(false),
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.string()).optional(),
  }),
  timestamp: z.string(),
  path: z.string(),
})

/**
 * 安全解析 API 回應（不拋錯，回傳 success/error）
 * 用法：safeParseResponse(data, marketOverviewSchema)
 */
export function safeParseResponse<T extends ZodTypeAny>(
  data: unknown,
  schema: T,
): { success: true; data: z.infer<T> } | { success: false; error: z.ZodError } {
  const result = schema.safeParse(data)
  if (result.success) {
    return { success: true, data: result.data as z.infer<T> }
  }
  console.warn('[Schema Validation] Failed:', result.error.flatten())
  return { success: false, error: result.error }
}
```

---

### Step 7｜index.ts（統一 export）

```typescript
// packages/zod-schemas/src/index.ts

// Auth schemas
export * from './auth.schema'

// Stock schemas
export * from './stock.schema'

// News schemas
export * from './news.schema'

// Screener schemas
export * from './screener.schema'

// API utilities
export * from './api.schema'

// Re-export zod for convenience
export { z } from 'zod'
```

---

## 驗收檢查

| 項目 | 方式 | 預期結果 |
|------|------|---------|
| Schema import | `import { loginSchema } from '@taiwan-stock/zod-schemas'` | 無錯誤 |
| 登入驗證 | `loginSchema.parse({ email: 'a@b.com', password: '123' })` | 通過 |
| 密碼強度 | `registerSchema.parse({ ..., password: 'weak' })` | ZodError |
| 跨欄位驗證 | `screenerFilterSchema.parse({ priceMin: 100, priceMax: 50 })` | ZodError |
| 型別推導 | `type Login = z.infer<typeof loginSchema>` | 正確型別 |
| type-check | `pnpm type-check` | 無錯誤 |

---

## 注意事項
- `safeParseResponse()` 在驗證失敗時只 `console.warn` 不拋錯，避免影響 UI 渲染
- `screenerFilterSchema` 的 `.refine()` 跨欄位驗證：兩個都 undefined 視為合法（optional）
- `loginSchema` 的 password 只驗證 `min(1)`（不做強度驗證），強度驗證只在「註冊」時做
- 此套件只依賴 `zod`，不依賴 `@taiwan-stock/types`，避免循環依賴


---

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

---
name: FA-05-frontend-ui-base-components
description: 建立前端共用 UI 元件庫基礎，整合 shadcn-vue + Tailwind CSS，建立 AppButton、AppInput、AppSelect、AppModal、AppPagination、AppTooltip 基礎元件。需在 FA-01 完成後執行，與 FA-02/FA-03 可並行。
---

# FA-05｜shadcn-ui 整合 + 基礎元件

## 角色
前端工程師 A — 基礎架構

## 輸入
- FA-01 完成（Monorepo 骨架、tailwind-config）

## 輸出
- `packages/ui` 完整設定（shadcn-vue + Tailwind）
- 6 個基礎 UI 元件（AppButton、AppInput、AppSelect、AppModal、AppPagination、AppTooltip）

---

## 目錄結構

```
packages/ui/
├── package.json
├── tsconfig.json
├── components.json       # shadcn-vue 設定
├── tailwind.config.ts
└── src/
    ├── index.ts
    ├── components/
    │   ├── base/
    │   │   ├── AppButton.vue
    │   │   ├── AppInput.vue
    │   │   ├── AppSelect.vue
    │   │   ├── AppModal.vue
    │   │   ├── AppPagination.vue
    │   │   └── AppTooltip.vue
    │   └── shadcn/       # shadcn 原始元件（自動生成）
    └── lib/
        └── utils.ts      # cn() 工具函式
```

---

## 執行步驟

### Step 1｜package.json + tsconfig.json

```json
// packages/ui/package.json
{
  "name": "@taiwan-stock/ui",
  "version": "0.0.0",
  "private": true,
  "exports": {
    ".": "./src/index.ts"
  },
  "scripts": {
    "type-check": "tsc --noEmit"
  },
  "dependencies": {
    "class-variance-authority": "^0.7.0",
    "clsx": "^2.1.0",
    "lucide-vue-next": "^0.378.0",
    "radix-vue": "^1.9.0",
    "tailwind-merge": "^2.3.0",
    "vue": "^3.4.0"
  },
  "devDependencies": {
    "@taiwan-stock/tailwind-config": "workspace:*",
    "@taiwan-stock/tsconfig": "workspace:*",
    "tailwindcss": "^3.4.0",
    "typescript": "^5.4.0"
  }
}
```

```json
// packages/ui/tsconfig.json
{
  "extends": "@taiwan-stock/tsconfig/vue",
  "include": ["src/**/*"],
  "exclude": ["node_modules"]
}
```

---

### Step 2｜tailwind.config.ts（繼承共用設定）

```typescript
// packages/ui/tailwind.config.ts
import baseConfig from '@taiwan-stock/tailwind-config'
import type { Config } from 'tailwindcss'

export default {
  ...baseConfig,
  content: ['./src/**/*.{vue,ts}'],
} satisfies Config
```

---

### Step 3｜lib/utils.ts（cn 工具函式）

```typescript
// packages/ui/src/lib/utils.ts
import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * 合併 Tailwind class，自動處理衝突
 * 用法：cn('px-4 py-2', isLarge && 'px-8', className)
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
```

---

### Step 4｜AppButton.vue

```vue
<!-- packages/ui/src/components/base/AppButton.vue -->
<script setup lang="ts">
import { computed } from 'vue'
import { cn } from '../../lib/utils'

interface Props {
  variant?: 'default' | 'outline' | 'ghost' | 'destructive' | 'link'
  size?: 'sm' | 'md' | 'lg' | 'icon'
  loading?: boolean
  disabled?: boolean
  type?: 'button' | 'submit' | 'reset'
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'default',
  size: 'md',
  loading: false,
  disabled: false,
  type: 'button',
})

const emit = defineEmits<{ click: [e: MouseEvent] }>()

const isDisabled = computed(() => props.disabled || props.loading)

const classes = computed(() =>
  cn(
    // 基礎樣式
    'inline-flex items-center justify-center gap-2 rounded-lg font-medium',
    'transition-all duration-150 cursor-pointer select-none',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
    'disabled:pointer-events-none disabled:opacity-50',
    // Variant
    {
      default: 'bg-up text-white hover:bg-up/90 focus-visible:ring-up',
      outline: 'border border-gray-200 bg-white hover:bg-gray-50 text-gray-900',
      ghost: 'hover:bg-gray-100 text-gray-700',
      destructive: 'bg-red-500 text-white hover:bg-red-600',
      link: 'text-up underline-offset-4 hover:underline p-0 h-auto',
    }[props.variant],
    // Size
    props.variant !== 'link' && {
      sm: 'h-8 px-3 text-xs',
      md: 'h-10 px-4 text-sm',
      lg: 'h-11 px-6 text-base',
      icon: 'h-10 w-10 p-0',
    }[props.size],
    props.class,
  ),
)
</script>

<template>
  <button
    :type="type"
    :disabled="isDisabled"
    :class="classes"
    @click="emit('click', $event)"
  >
    <!-- Loading spinner -->
    <svg
      v-if="loading"
      class="h-4 w-4 animate-spin"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
      <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
    <slot />
  </button>
</template>
```

---

### Step 5｜AppInput.vue

```vue
<!-- packages/ui/src/components/base/AppInput.vue -->
<script setup lang="ts">
import { computed, useId } from 'vue'
import { cn } from '../../lib/utils'

interface Props {
  modelValue?: string | number
  label?: string
  placeholder?: string
  error?: string
  disabled?: boolean
  type?: string
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  type: 'text',
  disabled: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  blur: [e: FocusEvent]
}>()

const id = useId()

const inputClass = computed(() =>
  cn(
    'w-full h-10 rounded-lg border px-3 text-sm text-gray-900',
    'bg-white placeholder:text-gray-400',
    'transition-colors duration-150 outline-none',
    'focus:border-up focus:ring-2 focus:ring-up/20',
    'disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-400',
    props.error ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-gray-200',
    props.class,
  ),
)
</script>

<template>
  <div class="flex flex-col gap-1">
    <label v-if="label" :for="id" class="text-sm font-medium text-gray-700">
      {{ label }}
    </label>
    <input
      :id="id"
      :type="type"
      :value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :class="inputClass"
      @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
      @blur="emit('blur', $event)"
    >
    <p v-if="error" class="text-xs text-red-500">{{ error }}</p>
  </div>
</template>
```

---

### Step 6｜AppSelect.vue

```vue
<!-- packages/ui/src/components/base/AppSelect.vue -->
<script setup lang="ts">
import { cn } from '../../lib/utils'

interface SelectOption {
  label: string
  value: string | number
}

interface Props {
  modelValue?: string | number
  options: SelectOption[]
  placeholder?: string
  label?: string
  error?: string
  disabled?: boolean
  class?: string
}

const props = withDefaults(defineProps<Props>(), { disabled: false })
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
</script>

<template>
  <div class="flex flex-col gap-1">
    <label v-if="label" class="text-sm font-medium text-gray-700">{{ label }}</label>
    <select
      :value="modelValue"
      :disabled="disabled"
      :class="cn(
        'h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm',
        'transition-colors outline-none focus:border-up focus:ring-2 focus:ring-up/20',
        'disabled:cursor-not-allowed disabled:bg-gray-50',
        props.class,
      )"
      @change="emit('update:modelValue', ($event.target as HTMLSelectElement).value)"
    >
      <option v-if="placeholder" value="" disabled selected>{{ placeholder }}</option>
      <option
        v-for="opt in options"
        :key="opt.value"
        :value="opt.value"
      >
        {{ opt.label }}
      </option>
    </select>
    <p v-if="error" class="text-xs text-red-500">{{ error }}</p>
  </div>
</template>
```

---

### Step 7｜AppModal.vue

```vue
<!-- packages/ui/src/components/base/AppModal.vue -->
<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'

interface Props {
  open: boolean
  title?: string
  size?: 'sm' | 'md' | 'lg'
}

const props = withDefaults(defineProps<Props>(), { size: 'md' })
const emit = defineEmits<{ close: [] }>()

const sizeClass = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close')
}

onMounted(() => document.addEventListener('keydown', onKeydown))
onUnmounted(() => document.removeEventListener('keydown', onKeydown))
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div
        v-if="open"
        class="fixed inset-0 z-50 flex items-center justify-center p-4"
        @click.self="emit('close')"
      >
        <!-- Backdrop -->
        <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" />

        <!-- Modal box -->
        <div
          :class="['relative w-full rounded-xl bg-white shadow-xl', sizeClass[size]]"
          role="dialog"
          aria-modal="true"
        >
          <!-- Header -->
          <div v-if="title || $slots.header" class="flex items-center justify-between border-b border-gray-100 px-6 py-4">
            <slot name="header">
              <h3 class="text-base font-semibold text-gray-900">{{ title }}</h3>
            </slot>
            <button
              class="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
              @click="emit('close')"
            >
              <svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <!-- Body -->
          <div class="px-6 py-4">
            <slot />
          </div>

          <!-- Footer -->
          <div v-if="$slots.footer" class="border-t border-gray-100 px-6 py-4">
            <slot name="footer" />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-enter-active, .modal-leave-active { transition: opacity 0.2s ease; }
.modal-enter-from, .modal-leave-to { opacity: 0; }
</style>
```

---

### Step 8｜AppPagination.vue

```vue
<!-- packages/ui/src/components/base/AppPagination.vue -->
<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  page: number
  totalPages: number
  total?: number
}

const props = defineProps<Props>()
const emit = defineEmits<{ 'page-change': [page: number] }>()

const pages = computed(() => {
  const arr: (number | '...')[] = []
  const { page, totalPages } = props
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1)
  arr.push(1)
  if (page > 3) arr.push('...')
  for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) arr.push(i)
  if (page < totalPages - 2) arr.push('...')
  arr.push(totalPages)
  return arr
})
</script>

<template>
  <div class="flex items-center gap-1">
    <button
      :disabled="page <= 1"
      class="flex h-8 w-8 items-center justify-center rounded-md border border-gray-200 text-sm disabled:opacity-40 hover:bg-gray-50"
      @click="emit('page-change', page - 1)"
    >‹</button>

    <template v-for="p in pages" :key="p">
      <span v-if="p === '...'" class="px-1 text-gray-400">…</span>
      <button
        v-else
        :class="[
          'flex h-8 w-8 items-center justify-center rounded-md text-sm font-medium',
          p === page
            ? 'bg-up text-white'
            : 'border border-gray-200 hover:bg-gray-50 text-gray-700',
        ]"
        @click="emit('page-change', p)"
      >{{ p }}</button>
    </template>

    <button
      :disabled="page >= totalPages"
      class="flex h-8 w-8 items-center justify-center rounded-md border border-gray-200 text-sm disabled:opacity-40 hover:bg-gray-50"
      @click="emit('page-change', page + 1)"
    >›</button>

    <span v-if="total !== undefined" class="ml-2 text-xs text-gray-400">
      共 {{ total }} 筆
    </span>
  </div>
</template>
```

---

### Step 9｜AppTooltip.vue

```vue
<!-- packages/ui/src/components/base/AppTooltip.vue -->
<script setup lang="ts">
import { ref } from 'vue'

interface Props {
  content: string
  placement?: 'top' | 'bottom' | 'left' | 'right'
}

withDefaults(defineProps<Props>(), { placement: 'top' })
const visible = ref(false)
</script>

<template>
  <div
    class="relative inline-flex"
    @mouseenter="visible = true"
    @mouseleave="visible = false"
  >
    <slot />
    <Transition name="tooltip">
      <div
        v-if="visible"
        :class="[
          'absolute z-50 whitespace-nowrap rounded-md bg-gray-900 px-2.5 py-1.5',
          'text-xs text-white shadow-sm pointer-events-none',
          placement === 'top' && 'bottom-full left-1/2 -translate-x-1/2 mb-1.5',
          placement === 'bottom' && 'top-full left-1/2 -translate-x-1/2 mt-1.5',
          placement === 'left' && 'right-full top-1/2 -translate-y-1/2 mr-1.5',
          placement === 'right' && 'left-full top-1/2 -translate-y-1/2 ml-1.5',
        ]"
      >{{ content }}</div>
    </Transition>
  </div>
</template>

<style scoped>
.tooltip-enter-active, .tooltip-leave-active { transition: opacity 0.15s; }
.tooltip-enter-from, .tooltip-leave-to { opacity: 0; }
</style>
```

---

### Step 10｜index.ts

```typescript
// packages/ui/src/index.ts
export { default as AppButton } from './components/base/AppButton.vue'
export { default as AppInput } from './components/base/AppInput.vue'
export { default as AppSelect } from './components/base/AppSelect.vue'
export { default as AppModal } from './components/base/AppModal.vue'
export { default as AppPagination } from './components/base/AppPagination.vue'
export { default as AppTooltip } from './components/base/AppTooltip.vue'
export { cn } from './lib/utils'
```

---

## 驗收檢查

| 元件 | 測試方式 | 預期結果 |
|------|---------|---------|
| AppButton | loading=true | 顯示 spinner，disabled |
| AppButton | variant='outline' | 白底邊框樣式 |
| AppInput | 輸入時 v-model 更新 | 父元件接收到值 |
| AppInput | error='錯誤訊息' | 紅色邊框 + 錯誤文字 |
| AppModal | open=true | 顯示 modal + backdrop |
| AppModal | 按 ESC | emit close |
| AppPagination | totalPages=10, page=5 | 省略號正確顯示 |
| AppTooltip | hover | 顯示 tooltip 文字 |

---

## 注意事項
- `AppModal` 使用 `<Teleport to="body">` 確保 z-index 不受父元素 overflow 影響
- `cn()` 使用 `tailwind-merge` 解決 class 衝突（如 `px-4 px-8` → 只保留 `px-8`）
- `AppButton` 的 variant='link' 不套用 size class（因為 link 樣式無需高度）
- `AppPagination` 的省略號邏輯：左右各最多顯示 3 個相鄰頁碼


---

---
name: FA-06-frontend-data-display-components
description: 建立台股專用資料展示元件，包含 StockPriceTag（漲跌顏色）、ChangePercent（漲跌幅格式化）、DataTable（排序/分頁/skeleton）、TrendBadge（連買連賣）、InstitutionalFlow（三大法人）、VolumeBar（成交量）。需在 FA-05 完成後執行。
---

# FA-06｜資料展示元件

## 角色
前端工程師 A — 基礎架構

## 輸入
- FA-05 完成（AppButton、cn 工具函式）
- FA-02 完成（共用型別）

## 輸出
- 6 個台股專用資料展示元件

---

## 執行步驟

### Step 1｜StockPriceTag.vue

```vue
<!-- packages/ui/src/components/data/StockPriceTag.vue -->
<script setup lang="ts">
import { computed } from 'vue'
import { cn } from '../../lib/utils'

interface Props {
  price: number
  change?: number
  changePct?: number | null
  size?: 'sm' | 'md' | 'lg'
  showArrow?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  size: 'md',
  showArrow: true,
})

const direction = computed(() => {
  if (!props.changePct && props.changePct !== 0) return 'flat'
  if (props.changePct > 0) return 'up'
  if (props.changePct < 0) return 'down'
  return 'flat'
})

const colorClass = computed(() => ({
  up: 'text-up',
  down: 'text-down',
  flat: 'text-gray-500',
}[direction.value]))

const badgeClass = computed(() => ({
  up: 'bg-up-soft text-up',
  down: 'bg-down-soft text-down',
  flat: 'bg-gray-100 text-gray-500',
}[direction.value]))

const arrow = computed(() => ({
  up: '▲',
  down: '▼',
  flat: '—',
}[direction.value]))

const priceSize = computed(() => ({
  sm: 'text-base font-medium',
  md: 'text-xl font-semibold',
  lg: 'text-3xl font-bold',
}[props.size]))

const formattedPct = computed(() => {
  if (props.changePct == null) return null
  const sign = props.changePct >= 0 ? '+' : ''
  return `${sign}${props.changePct.toFixed(2)}%`
})
</script>

<template>
  <div class="inline-flex items-baseline gap-2">
    <!-- 收盤價 -->
    <span :class="[priceSize, 'font-mono tabular-nums', colorClass]">
      {{ price.toFixed(2) }}
    </span>

    <!-- 漲跌幅 badge -->
    <span
      v-if="formattedPct"
      :class="['inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-xs font-semibold', badgeClass]"
    >
      <span v-if="showArrow">{{ arrow }}</span>
      {{ formattedPct }}
    </span>
  </div>
</template>
```

---

### Step 2｜ChangePercent.vue

```vue
<!-- packages/ui/src/components/data/ChangePercent.vue -->
<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  value: number | null
  showSign?: boolean
  decimals?: number
}

const props = withDefaults(defineProps<Props>(), {
  showSign: true,
  decimals: 2,
})

const formatted = computed(() => {
  if (props.value == null) return '—'
  const sign = props.showSign && props.value > 0 ? '+' : ''
  return `${sign}${props.value.toFixed(props.decimals)}%`
})

const colorClass = computed(() => {
  if (props.value == null) return 'text-gray-400'
  if (props.value > 0) return 'text-up'
  if (props.value < 0) return 'text-down'
  return 'text-gray-500'
})
</script>

<template>
  <span :class="['font-mono tabular-nums text-sm font-medium', colorClass]">
    {{ formatted }}
  </span>
</template>
```

---

### Step 3｜DataTable.vue

```vue
<!-- packages/ui/src/components/data/DataTable.vue -->
<script setup lang="ts" generic="T extends Record<string, unknown>">
import { ref, computed } from 'vue'

interface Column<Row> {
  key: keyof Row | string
  label: string
  sortable?: boolean
  align?: 'left' | 'center' | 'right'
  width?: string
}

interface Props {
  columns: Column<T>[]
  data: T[]
  loading?: boolean
  skeletonRows?: number
  rowKey?: keyof T
  stickyHeader?: boolean
  emptyText?: string
  onRowClick?: (row: T) => void
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  skeletonRows: 10,
  emptyText: '目前沒有資料',
  stickyHeader: true,
})

const sortKey = ref<string | null>(null)
const sortOrder = ref<'asc' | 'desc'>('asc')

function handleSort(key: string, sortable?: boolean) {
  if (!sortable) return
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortKey.value = key
    sortOrder.value = 'asc'
  }
}

const alignClass = (align?: string) => ({
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
}[align ?? 'left'])
</script>

<template>
  <div class="w-full overflow-x-auto rounded-xl border border-gray-100">
    <table class="w-full text-sm">
      <!-- Header -->
      <thead>
        <tr class="border-b border-gray-100 bg-gray-50">
          <th
            v-for="col in columns"
            :key="String(col.key)"
            :class="[
              'px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-gray-400',
              alignClass(col.align),
              col.sortable && 'cursor-pointer select-none hover:text-gray-600',
              stickyHeader && 'sticky top-0 bg-gray-50',
              col.width ?? '',
            ]"
            @click="handleSort(String(col.key), col.sortable)"
          >
            <span class="inline-flex items-center gap-1">
              {{ col.label }}
              <span v-if="col.sortable" class="text-gray-300">
                {{ sortKey === String(col.key) ? (sortOrder === 'asc' ? '↑' : '↓') : '↕' }}
              </span>
            </span>
          </th>
        </tr>
      </thead>

      <!-- Skeleton loading -->
      <tbody v-if="loading">
        <tr v-for="i in skeletonRows" :key="i" class="border-b border-gray-50">
          <td v-for="col in columns" :key="String(col.key)" class="px-3 py-3">
            <div class="h-4 animate-pulse rounded bg-gray-100" />
          </td>
        </tr>
      </tbody>

      <!-- Empty state -->
      <tbody v-else-if="data.length === 0">
        <tr>
          <td :colspan="columns.length" class="py-12 text-center text-sm text-gray-400">
            {{ emptyText }}
          </td>
        </tr>
      </tbody>

      <!-- Data rows -->
      <tbody v-else>
        <tr
          v-for="(row, i) in data"
          :key="rowKey ? String(row[rowKey]) : i"
          :class="[
            'border-b border-gray-50 transition-colors',
            onRowClick && 'cursor-pointer hover:bg-gray-50',
          ]"
          @click="onRowClick?.(row)"
        >
          <td
            v-for="col in columns"
            :key="String(col.key)"
            :class="['px-3 py-3 text-gray-800', alignClass(col.align)]"
          >
            <!-- 允許父元件 slot 自訂渲染 -->
            <slot :name="`cell-${String(col.key)}`" :row="row" :value="row[col.key as keyof T]">
              {{ row[col.key as keyof T] }}
            </slot>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
```

---

### Step 4｜TrendBadge.vue

```vue
<!-- packages/ui/src/components/data/TrendBadge.vue -->
<script setup lang="ts">
interface Props {
  days: number
  direction: 'buy' | 'sell'
  size?: 'sm' | 'md'
}

withDefaults(defineProps<Props>(), { size: 'md' })
</script>

<template>
  <span
    :class="[
      'inline-flex items-center gap-1 rounded-full font-semibold',
      size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-xs',
      direction === 'buy'
        ? 'bg-up-soft text-up'
        : 'bg-down-soft text-down',
    ]"
  >
    <span>{{ direction === 'buy' ? '▲' : '▼' }}</span>
    <span>連{{ direction === 'buy' ? '買' : '賣' }} {{ days }} 日</span>
  </span>
</template>
```

---

### Step 5｜InstitutionalFlow.vue

```vue
<!-- packages/ui/src/components/data/InstitutionalFlow.vue -->
<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  foreignNet: number
  trustNet: number
  dealerNet: number
  showBars?: boolean
}

const props = withDefaults(defineProps<Props>(), { showBars: true })

const items = computed(() => [
  { label: '外資', value: props.foreignNet },
  { label: '投信', value: props.trustNet },
  { label: '自營', value: props.dealerNet },
])

const maxAbs = computed(() =>
  Math.max(...items.value.map(i => Math.abs(i.value)), 1)
)

function fmt(v: number): string {
  const abs = Math.abs(v)
  const sign = v >= 0 ? '+' : '-'
  if (abs >= 1e8) return `${sign}${(abs / 1e8).toFixed(1)}億`
  if (abs >= 1e4) return `${sign}${(abs / 1e4).toFixed(0)}萬`
  return `${sign}${abs.toLocaleString()}`
}
</script>

<template>
  <div class="space-y-2">
    <div v-for="item in items" :key="item.label" class="flex items-center gap-2">
      <span class="w-8 text-right text-xs text-gray-500">{{ item.label }}</span>

      <!-- 進度條 -->
      <div v-if="showBars" class="flex h-2.5 flex-1 overflow-hidden rounded-full bg-gray-100">
        <div
          :class="['h-full rounded-full transition-all', item.value >= 0 ? 'bg-up ml-auto' : 'bg-down']"
          :style="{ width: `${(Math.abs(item.value) / maxAbs) * 100}%` }"
        />
      </div>

      <!-- 數值 -->
      <span
        :class="['w-20 text-right font-mono text-xs font-semibold tabular-nums', item.value >= 0 ? 'text-up' : 'text-down']"
      >
        {{ fmt(item.value) }}
      </span>
    </div>
  </div>
</template>
```

---

### Step 6｜VolumeBar.vue

```vue
<!-- packages/ui/src/components/data/VolumeBar.vue -->
<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  volume: number
  maxVolume: number
  isUp?: boolean        // 當日漲跌（決定顏色）
  showLabel?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  isUp: true,
  showLabel: false,
})

const pct = computed(() =>
  props.maxVolume > 0
    ? Math.min((props.volume / props.maxVolume) * 100, 100)
    : 0
)

function fmt(v: number): string {
  if (v >= 1e4) return `${(v / 1e4).toFixed(1)}萬`
  return v.toLocaleString()
}
</script>

<template>
  <div class="flex items-center gap-1.5">
    <div class="h-2.5 flex-1 overflow-hidden rounded-full bg-gray-100">
      <div
        :class="['h-full rounded-full transition-all', isUp ? 'bg-up/60' : 'bg-down/60']"
        :style="{ width: `${pct}%` }"
      />
    </div>
    <span v-if="showLabel" class="w-14 text-right font-mono text-xs text-gray-400">
      {{ fmt(volume) }}
    </span>
  </div>
</template>
```

---

### Step 7｜更新 packages/ui/src/index.ts

```typescript
// packages/ui/src/index.ts（新增資料展示元件）

// 基礎元件（FA-05）
export { default as AppButton } from './components/base/AppButton.vue'
export { default as AppInput } from './components/base/AppInput.vue'
export { default as AppSelect } from './components/base/AppSelect.vue'
export { default as AppModal } from './components/base/AppModal.vue'
export { default as AppPagination } from './components/base/AppPagination.vue'
export { default as AppTooltip } from './components/base/AppTooltip.vue'

// 資料展示元件（FA-06）
export { default as StockPriceTag } from './components/data/StockPriceTag.vue'
export { default as ChangePercent } from './components/data/ChangePercent.vue'
export { default as DataTable } from './components/data/DataTable.vue'
export { default as TrendBadge } from './components/data/TrendBadge.vue'
export { default as InstitutionalFlow } from './components/data/InstitutionalFlow.vue'
export { default as VolumeBar } from './components/data/VolumeBar.vue'

// 工具
export { cn } from './lib/utils'
```

---

## 驗收檢查

| 元件 | 測試案例 | 預期結果 |
|------|---------|---------|
| StockPriceTag | changePct=2.35 | 紅色 +2.35% badge |
| StockPriceTag | changePct=-1.20 | 綠色 -1.20% badge |
| StockPriceTag | changePct=0 | 灰色 0.00% badge |
| ChangePercent | value=null | 顯示「—」|
| DataTable | loading=true | skeleton 骨架屏 |
| DataTable | data=[] | 顯示空狀態文字 |
| DataTable | 點擊可排序欄位 | 排序圖示切換 |
| TrendBadge | direction='buy', days=5 | 「▲ 連買 5 日」紅色 badge |
| InstitutionalFlow | foreignNet=-1e8 | 紅色進度條靠右（賣超）|
| VolumeBar | volume=5000, max=10000 | 50% 寬度 |

---

## 注意事項
- `DataTable` 使用 TypeScript 泛型（`generic="T"`），確保型別安全
- `DataTable` 的 slot 名稱格式為 `cell-{key}`，父元件可覆寫特定欄位的渲染
- `InstitutionalFlow` 的 `fmt()` 自動選擇億/萬/元格式，處理台股大數值
- `StockPriceTag` 的 `showArrow=false` 可只顯示顏色不顯示箭頭（用於精簡版）


---

---
name: FA-07-frontend-feedback-news-auth-components
description: 建立前端回饋、新聞與認證元件，包含 LoadingSkeleton（骨架屏）、EmptyState（空狀態）、NewsCard（新聞卡片）、NewsFeed（新聞列表+無限捲動）、MopsAnnouncementTag（重大訊息標籤）、GoogleLoginButton、UserAvatar。需在 FA-05、FA-06 完成後執行。
---

# FA-07｜回饋 + 新聞 + 認證元件

## 角色
前端工程師 A — 基礎架構

## 輸入
- FA-05 完成（AppButton、cn 工具函式）
- FA-06 完成（資料展示元件）
- FA-02 完成（NewsItem、NewsCategory 型別）
- FA-04 完成（stockApi.getLatestNews、stockApi.getStockNews）

## 輸出
- 7 個元件（LoadingSkeleton、EmptyState、NewsCard、NewsFeed、MopsAnnouncementTag、GoogleLoginButton、UserAvatar）

---

## 執行步驟

### Step 1｜LoadingSkeleton.vue

```vue
<!-- packages/ui/src/components/feedback/LoadingSkeleton.vue -->
<script setup lang="ts">
interface Props {
  type?: 'table' | 'chart' | 'card' | 'list' | 'text'
  rows?: number
}

withDefaults(defineProps<Props>(), { type: 'text', rows: 3 })
</script>

<template>
  <!-- Table skeleton -->
  <div v-if="type === 'table'" class="w-full">
    <div class="mb-2 h-9 animate-pulse rounded-lg bg-gray-100" />
    <div v-for="i in rows" :key="i" class="mb-1.5 flex gap-2">
      <div class="h-10 flex-1 animate-pulse rounded bg-gray-50" style="animation-delay: 0.05s" />
      <div class="h-10 w-24 animate-pulse rounded bg-gray-50" style="animation-delay: 0.1s" />
      <div class="h-10 w-20 animate-pulse rounded bg-gray-50" style="animation-delay: 0.15s" />
    </div>
  </div>

  <!-- Chart skeleton -->
  <div v-else-if="type === 'chart'" class="h-60 w-full animate-pulse rounded-xl bg-gray-100">
    <div class="flex h-full items-end gap-1 px-4 pb-4 pt-6">
      <div v-for="i in 12" :key="i"
        class="flex-1 animate-pulse rounded-t bg-gray-200"
        :style="{ height: `${20 + Math.random() * 60}%`, animationDelay: `${i * 0.05}s` }"
      />
    </div>
  </div>

  <!-- Card skeleton -->
  <div v-else-if="type === 'card'" class="rounded-xl border border-gray-100 p-5">
    <div class="mb-3 h-4 w-1/3 animate-pulse rounded bg-gray-100" />
    <div class="mb-2 h-8 w-1/2 animate-pulse rounded bg-gray-100" />
    <div class="h-3 w-2/3 animate-pulse rounded bg-gray-50" />
  </div>

  <!-- List skeleton -->
  <div v-else-if="type === 'list'" class="space-y-3">
    <div v-for="i in rows" :key="i" class="flex items-start gap-3">
      <div class="mt-1 h-4 w-4 flex-shrink-0 animate-pulse rounded-full bg-gray-100" />
      <div class="flex-1 space-y-1.5">
        <div class="h-3.5 animate-pulse rounded bg-gray-100" :style="{ width: `${60 + (i % 3) * 15}%` }" />
        <div class="h-3 w-1/3 animate-pulse rounded bg-gray-50" />
      </div>
    </div>
  </div>

  <!-- Text skeleton（預設）-->
  <div v-else class="space-y-2">
    <div v-for="i in rows" :key="i"
      class="h-3.5 animate-pulse rounded bg-gray-100"
      :style="{ width: `${100 - (i - 1) * 15}%`, animationDelay: `${i * 0.05}s` }"
    />
  </div>
</template>
```

---

### Step 2｜EmptyState.vue

```vue
<!-- packages/ui/src/components/feedback/EmptyState.vue -->
<script setup lang="ts">
interface Props {
  title?: string
  description?: string
  icon?: 'search' | 'chart' | 'star' | 'news' | 'filter'
}

withDefaults(defineProps<Props>(), {
  title: '目前沒有資料',
  icon: 'chart',
})

const icons = {
  search: '🔍',
  chart: '📊',
  star: '⭐',
  news: '📰',
  filter: '🔭',
}
</script>

<template>
  <div class="flex flex-col items-center justify-center gap-3 py-16 text-center">
    <div class="text-4xl">{{ icons[icon] }}</div>
    <div>
      <p class="text-sm font-medium text-gray-600">{{ title }}</p>
      <p v-if="description" class="mt-1 text-xs text-gray-400">{{ description }}</p>
    </div>
    <!-- action slot -->
    <slot name="action" />
  </div>
</template>
```

---

### Step 3｜MopsAnnouncementTag.vue

```vue
<!-- packages/ui/src/components/news/MopsAnnouncementTag.vue -->
<script setup lang="ts">
import type { NewsCategory } from '@taiwan-stock/types'
import { NEWS_CATEGORY_LABEL, NEWS_CATEGORY_COLOR } from '@taiwan-stock/types'

interface Props {
  category: NewsCategory
  size?: 'sm' | 'md'
}

withDefaults(defineProps<Props>(), { size: 'sm' })
</script>

<template>
  <span
    :class="[
      'inline-flex items-center rounded font-semibold',
      size === 'sm' ? 'px-1.5 py-0.5 text-xs' : 'px-2 py-1 text-xs',
    ]"
    :style="{
      backgroundColor: NEWS_CATEGORY_COLOR[category].bg,
      color: NEWS_CATEGORY_COLOR[category].text,
    }"
  >
    {{ NEWS_CATEGORY_LABEL[category] }}
  </span>
</template>
```

---

### Step 4｜NewsCard.vue

```vue
<!-- packages/ui/src/components/news/NewsCard.vue -->
<script setup lang="ts">
import { computed } from 'vue'
import type { NewsItem } from '@taiwan-stock/types'
import { NEWS_SOURCE_LABEL } from '@taiwan-stock/types'
import MopsAnnouncementTag from './MopsAnnouncementTag.vue'

interface Props {
  news: NewsItem
}

const props = defineProps<Props>()

/** 相對時間格式化 */
const relativeTime = computed(() => {
  const diff = Date.now() - new Date(props.news.publishedAt).getTime()
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return '剛剛'
  if (mins < 60) return `${mins} 分鐘前`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} 小時前`
  const days = Math.floor(hours / 24)
  return `${days} 天前`
})

const sourceLabel = computed(() =>
  NEWS_SOURCE_LABEL[props.news.source] ?? props.news.source
)
</script>

<template>
  <a
    :href="news.url"
    target="_blank"
    rel="noopener noreferrer"
    class="block rounded-lg p-3.5 transition-colors hover:bg-gray-50"
  >
    <!-- 來源 + 時間 -->
    <div class="mb-1.5 flex items-center gap-2">
      <MopsAnnouncementTag :category="news.category" />
      <span class="text-xs text-gray-400">{{ sourceLabel }}</span>
      <span class="ml-auto text-xs text-gray-400">{{ relativeTime }}</span>
    </div>

    <!-- 標題 -->
    <p class="line-clamp-2 text-sm font-medium leading-snug text-gray-800 hover:text-up">
      {{ news.title }}
    </p>

    <!-- 摘要 -->
    <p v-if="news.summary" class="mt-1 line-clamp-1 text-xs text-gray-400">
      {{ news.summary }}
    </p>
  </a>
</template>
```

---

### Step 5｜NewsFeed.vue（無限捲動）

```vue
<!-- packages/ui/src/components/news/NewsFeed.vue -->
<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue'
import type { NewsItem, NewsSource, NewsCategory } from '@taiwan-stock/types'
import { stockApi } from '@taiwan-stock/api-client'
import NewsCard from './NewsCard.vue'
import LoadingSkeleton from '../feedback/LoadingSkeleton.vue'
import EmptyState from '../feedback/EmptyState.vue'

interface Props {
  stockId?: string          // 有值查個股新聞，無值查市場新聞
  source?: NewsSource
  category?: NewsCategory
  pageSize?: number
}

const props = withDefaults(defineProps<Props>(), { pageSize: 20 })

const items = ref<NewsItem[]>([])
const page = ref(1)
const totalPages = ref(1)
const loading = ref(false)
const loadingMore = ref(false)

// 無限捲動觸發器
const sentinel = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | null = null

async function loadNews(reset = false): Promise<void> {
  if (reset) {
    page.value = 1
    items.value = []
    totalPages.value = 1
  }

  if (loading.value || loadingMore.value) return

  reset ? (loading.value = true) : (loadingMore.value = true)

  try {
    const params = {
      page: page.value,
      limit: props.pageSize,
      source: props.source,
      category: props.category,
    }

    const res = props.stockId
      ? await stockApi.getStockNews(props.stockId, params)
      : await stockApi.getLatestNews(params)

    items.value = reset ? res.items : [...items.value, ...res.items]
    totalPages.value = res.totalPages
    page.value++
  } catch (e) {
    console.warn('[NewsFeed] load failed', e)
  } finally {
    loading.value = false
    loadingMore.value = false
  }
}

onMounted(() => {
  loadNews(true)

  // IntersectionObserver 無限捲動
  observer = new IntersectionObserver(
    (entries) => {
      if (entries[0]?.isIntersecting && page.value <= totalPages.value && !loadingMore.value) {
        loadNews()
      }
    },
    { threshold: 0.1 },
  )
  if (sentinel.value) observer.observe(sentinel.value)
})

onUnmounted(() => observer?.disconnect())

// stockId 或 source 改變時重新載入
watch([() => props.stockId, () => props.source, () => props.category], () => loadNews(true))
</script>

<template>
  <div>
    <!-- 初始載入 -->
    <LoadingSkeleton v-if="loading" type="list" :rows="5" />

    <!-- 無資料 -->
    <EmptyState
      v-else-if="!loading && items.length === 0"
      title="目前沒有相關新聞"
      icon="news"
    />

    <!-- 新聞列表 -->
    <template v-else>
      <div class="divide-y divide-gray-50">
        <NewsCard v-for="item in items" :key="item.id" :news="item" />
      </div>

      <!-- 載入更多 skeleton -->
      <div v-if="loadingMore" class="px-3 py-4">
        <LoadingSkeleton type="list" :rows="3" />
      </div>

      <!-- 已到底 -->
      <p v-else-if="page > totalPages" class="py-6 text-center text-xs text-gray-300">
        已顯示全部新聞
      </p>
    </template>

    <!-- 無限捲動觸發點 -->
    <div ref="sentinel" class="h-1" />
  </div>
</template>
```

---

### Step 6｜GoogleLoginButton.vue

```vue
<!-- packages/ui/src/components/auth/GoogleLoginButton.vue -->
<script setup lang="ts">
interface Props {
  loading?: boolean
  label?: string
  fullWidth?: boolean
}

withDefaults(defineProps<Props>(), {
  loading: false,
  label: '使用 Google 繼續',
  fullWidth: false,
})

const emit = defineEmits<{ click: [] }>()
</script>

<template>
  <button
    :disabled="loading"
    :class="[
      'inline-flex items-center justify-center gap-3 rounded-lg border border-gray-200',
      'bg-white px-4 py-2.5 text-sm font-medium text-gray-700 shadow-sm',
      'transition-all hover:border-gray-300 hover:shadow',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
      'disabled:cursor-not-allowed disabled:opacity-60',
      fullWidth && 'w-full',
    ]"
    type="button"
    @click="emit('click')"
  >
    <!-- Google Logo SVG（符合品牌規範）-->
    <svg
      v-if="!loading"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>

    <!-- Loading spinner -->
    <svg v-else class="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
      <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
      <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>

    {{ label }}
  </button>
</template>
```

---

### Step 7｜UserAvatar.vue

```vue
<!-- packages/ui/src/components/auth/UserAvatar.vue -->
<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  avatarUrl?: string | null
  nickname: string
  size?: 'xs' | 'sm' | 'md' | 'lg'
}

const props = withDefaults(defineProps<Props>(), { size: 'md' })

const sizeClass = {
  xs: 'h-6 w-6 text-xs',
  sm: 'h-8 w-8 text-xs',
  md: 'h-9 w-9 text-sm',
  lg: 'h-12 w-12 text-base',
}

const initials = computed(() =>
  props.nickname.slice(0, 2)
)
</script>

<template>
  <div
    :class="[
      'flex flex-shrink-0 items-center justify-center rounded-full',
      sizeClass[size],
      avatarUrl ? 'overflow-hidden' : 'bg-blue-50 font-semibold text-blue-600',
    ]"
  >
    <img
      v-if="avatarUrl"
      :src="avatarUrl"
      :alt="nickname"
      class="h-full w-full object-cover"
      referrerpolicy="no-referrer"
    >
    <span v-else>{{ initials }}</span>
  </div>
</template>
```

---

### Step 8｜更新 packages/ui/src/index.ts（完整）

```typescript
// packages/ui/src/index.ts
// 基礎元件
export { default as AppButton } from './components/base/AppButton.vue'
export { default as AppInput } from './components/base/AppInput.vue'
export { default as AppSelect } from './components/base/AppSelect.vue'
export { default as AppModal } from './components/base/AppModal.vue'
export { default as AppPagination } from './components/base/AppPagination.vue'
export { default as AppTooltip } from './components/base/AppTooltip.vue'

// 資料展示元件
export { default as StockPriceTag } from './components/data/StockPriceTag.vue'
export { default as ChangePercent } from './components/data/ChangePercent.vue'
export { default as DataTable } from './components/data/DataTable.vue'
export { default as TrendBadge } from './components/data/TrendBadge.vue'
export { default as InstitutionalFlow } from './components/data/InstitutionalFlow.vue'
export { default as VolumeBar } from './components/data/VolumeBar.vue'

// 回饋元件
export { default as LoadingSkeleton } from './components/feedback/LoadingSkeleton.vue'
export { default as EmptyState } from './components/feedback/EmptyState.vue'

// 新聞元件
export { default as MopsAnnouncementTag } from './components/news/MopsAnnouncementTag.vue'
export { default as NewsCard } from './components/news/NewsCard.vue'
export { default as NewsFeed } from './components/news/NewsFeed.vue'

// 認證元件
export { default as GoogleLoginButton } from './components/auth/GoogleLoginButton.vue'
export { default as UserAvatar } from './components/auth/UserAvatar.vue'

// 工具
export { cn } from './lib/utils'
```

---

## 驗收檢查

| 元件 | 測試案例 | 預期結果 |
|------|---------|---------|
| LoadingSkeleton | type='table' | 表格骨架 |
| LoadingSkeleton | type='chart' | 長條圖骨架 |
| EmptyState | 預設 | 顯示 📊 + 文字 |
| MopsAnnouncementTag | category='major_announcement' | 藍色「重大訊息」|
| NewsCard | news item | 顯示 tag + 標題 + 相對時間 |
| NewsFeed | stockId='2330' | 載入 2330 相關新聞 |
| NewsFeed | 捲動到底 | 自動載入下一頁 |
| GoogleLoginButton | loading=true | spinner + disabled |
| UserAvatar | avatarUrl=null | 顯示名稱首 2 字 |
| UserAvatar | avatarUrl='https://...' | 顯示圖片 |

---

## packages/ui 完成後總覽

| 類別 | 元件數 | 元件名稱 |
|------|-------|---------|
| 基礎元件（FA-05）| 6 | AppButton/Input/Select/Modal/Pagination/Tooltip |
| 資料展示（FA-06）| 6 | StockPriceTag/ChangePercent/DataTable/TrendBadge/InstitutionalFlow/VolumeBar |
| 回饋（FA-07）| 2 | LoadingSkeleton/EmptyState |
| 新聞（FA-07）| 3 | MopsAnnouncementTag/NewsCard/NewsFeed |
| 認證（FA-07）| 2 | GoogleLoginButton/UserAvatar |
| **合計** | **19** | |

---

## 注意事項
- `NewsFeed` 使用 `IntersectionObserver` 無限捲動，不依賴 scroll 事件（效能更好）
- `NewsCard` 的 `relativeTime` 為客戶端計算，需注意伺服器時間與客戶端時間差
- `UserAvatar` 加上 `referrerpolicy="no-referrer"` 確保 Google 大頭貼可正常載入
- `GoogleLoginButton` 的 SVG logo 直接內嵌，符合 Google 品牌規範（不可更改顏色）


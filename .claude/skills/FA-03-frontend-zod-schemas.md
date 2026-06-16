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
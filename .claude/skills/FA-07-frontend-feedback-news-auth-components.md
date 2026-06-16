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
---
name: FB-05-apps-web-init
description: 初始化 apps/web 主站 Vue3 應用，設定 Vite、Vue Router（含 Navigation Guard）、Pinia（useAuthStore/useMarketStore/useStockStore/useWatchlistStore）、DefaultLayout、AuthLayout，整合 API Client interceptor。需在 FA-01~FA-04、FC-01 完成後執行。
---

# FB-05｜apps/web 初始化

## 角色
前端工程師 B — 圖表 + 主站核心頁面

## 輸入
- FA-01 完成（Monorepo 骨架）
- FA-04 完成（api-client）
- FC-01 完成（Pinia stores）

## 輸出
- `apps/web` 可啟動的 Vue3 主站骨架（port 3000）
- Vue Router（含 Navigation Guard）
- DefaultLayout、AuthLayout

---

## 目錄結構

```
apps/web/
├── package.json
├── tsconfig.json
├── vite.config.ts
├── index.html
└── src/
    ├── main.ts
    ├── app.vue
    ├── router/
    │   └── index.ts
    ├── stores/           # 由 FC-01 建立
    ├── layouts/
    │   ├── DefaultLayout.vue
    │   └── AuthLayout.vue
    ├── views/            # 各頁面（後續 Agent 建立）
    └── assets/
        └── main.css
```

---

## 執行步驟

### Step 1｜package.json

```json
// apps/web/package.json
{
  "name": "@taiwan-stock/web",
  "version": "0.0.0",
  "private": true,
  "scripts": {
    "dev": "vite",
    "build": "vue-tsc --noEmit && vite build",
    "preview": "vite preview",
    "lint": "eslint src --ext .vue,.ts",
    "type-check": "vue-tsc --noEmit"
  },
  "dependencies": {
    "vue": "^3.4.0",
    "vue-router": "^4.3.0",
    "pinia": "^2.1.0",
    "@taiwan-stock/types": "workspace:*",
    "@taiwan-stock/zod-schemas": "workspace:*",
    "@taiwan-stock/api-client": "workspace:*",
    "@taiwan-stock/ui": "workspace:*",
    "@taiwan-stock/charts": "workspace:*"
  },
  "devDependencies": {
    "@taiwan-stock/tsconfig": "workspace:*",
    "@taiwan-stock/eslint-config": "workspace:*",
    "@taiwan-stock/tailwind-config": "workspace:*",
    "@vitejs/plugin-vue": "^5.0.0",
    "autoprefixer": "^10.4.0",
    "tailwindcss": "^3.4.0",
    "typescript": "^5.4.0",
    "vite": "^5.2.0",
    "vue-tsc": "^2.0.0"
  }
}
```

---

### Step 2｜vite.config.ts

```typescript
// apps/web/vite.config.ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: { '@': resolve(__dirname, 'src') },
  },
  server: {
    port: 3000,
    proxy: {
      '/api/stock': {
        target: 'http://localhost:3002',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/stock/, '/api'),
      },
      '/api/auth': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/auth/, '/api'),
      },
    },
  },
})
```

---

### Step 3｜tsconfig.json

```json
// apps/web/tsconfig.json
{
  "extends": "@taiwan-stock/tsconfig/vue",
  "compilerOptions": {
    "baseUrl": ".",
    "paths": { "@/*": ["src/*"] }
  },
  "include": ["src/**/*", "env.d.ts"],
  "exclude": ["node_modules", "dist"]
}
```

---

### Step 4｜tailwind.config.ts

```typescript
// apps/web/tailwind.config.ts
import baseConfig from '@taiwan-stock/tailwind-config'
import type { Config } from 'tailwindcss'

export default {
  ...baseConfig,
  content: [
    './index.html',
    './src/**/*.{vue,ts}',
    '../../packages/ui/src/**/*.{vue,ts}',
    '../../packages/charts/src/**/*.{vue,ts}',
  ],
} satisfies Config
```

---

### Step 5｜src/main.ts

```typescript
// apps/web/src/main.ts
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { setupTokenStore, setupInterceptors, stockApiClient, authApiClient } from '@taiwan-stock/api-client'
import './assets/main.css'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(router)

// 初始化後才設定 interceptor（需要 Pinia 已就緒）
import { useAuthStore } from '@/stores/auth.store'

const authStore = useAuthStore()

setupTokenStore({
  getAccessToken: () => authStore.accessToken,
  getRefreshToken: () => authStore.refreshToken,
  setTokens: (access, refresh) => authStore.setTokens(access, refresh),
  clearTokens: () => authStore.clearTokens(),
  redirectToLogin: () => router.push('/login'),
})

setupInterceptors(stockApiClient)
setupInterceptors(authApiClient, true)

app.mount('#app')
```

---

### Step 6｜src/router/index.ts

```typescript
// apps/web/src/router/index.ts
import { createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('@/layouts/DefaultLayout.vue'),
    children: [
      { path: '', name: 'home', component: () => import('@/views/Home/index.vue') },
      { path: 'market', name: 'market', component: () => import('@/views/Home/index.vue') },
      { path: 'stocks/:id', name: 'stock-detail', component: () => import('@/views/Stock/index.vue') },
      { path: 'institutional', name: 'institutional', component: () => import('@/views/Institutional/index.vue') },
      { path: 'margin', name: 'margin', component: () => import('@/views/Margin/index.vue') },
      { path: 'screener', name: 'screener', component: () => import('@/views/Screener/index.vue') },
      {
        path: 'watchlist',
        name: 'watchlist',
        component: () => import('@/views/Watchlist/index.vue'),
        meta: { requiresAuth: true },
      },
    ],
  },
  {
    path: '/',
    component: () => import('@/layouts/AuthLayout.vue'),
    children: [
      { path: 'login', name: 'login', component: () => import('@/views/Auth/Login.vue') },
      { path: 'register', name: 'register', component: () => import('@/views/Auth/Register.vue') },
      { path: 'auth/callback', name: 'auth-callback', component: () => import('@/views/Auth/Callback.vue') },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0, behavior: 'smooth' }),
})

// Navigation Guard
router.beforeEach((to, _from, next) => {
  // 動態 import pinia store（避免循環依賴）
  const { useAuthStore } = require('@/stores/auth.store')
  const authStore = useAuthStore()

  if (to.meta['requiresAuth'] && !authStore.isLoggedIn) {
    next({ name: 'login', query: { redirect: to.fullPath } })
  } else if ((to.name === 'login' || to.name === 'register') && authStore.isLoggedIn) {
    next({ name: 'home' })
  } else {
    next()
  }
})

// 更新 document.title
router.afterEach((to) => {
  const titleMap: Record<string, string> = {
    home: '大盤總覽',
    'stock-detail': '個股詳情',
    institutional: '法人動向',
    margin: '融資融券',
    screener: '選股篩選器',
    watchlist: '自選股',
    login: '登入',
    register: '註冊',
  }
  const title = to.name ? (titleMap[String(to.name)] ?? '') : ''
  document.title = title ? `${title} — 台股盤後資料站` : '台股盤後資料站'
})

export default router
```

---

### Step 7｜DefaultLayout.vue

```vue
<!-- apps/web/src/layouts/DefaultLayout.vue -->
<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/stores/auth.store'
import { stockApi } from '@taiwan-stock/api-client'
import type { StockSearchItem } from '@taiwan-stock/types'
import { UserAvatar } from '@taiwan-stock/ui'

const router = useRouter()
const authStore = useAuthStore()
const { isLoggedIn, user } = storeToRefs(authStore)

// 搜尋欄
const searchQuery = ref('')
const searchResults = ref<StockSearchItem[]>([])
const showDropdown = ref(false)
let debounceTimer: ReturnType<typeof setTimeout> | null = null

async function onSearch(q: string): Promise<void> {
  searchQuery.value = q
  if (debounceTimer) clearTimeout(debounceTimer)
  if (!q.trim()) { searchResults.value = []; showDropdown.value = false; return }
  debounceTimer = setTimeout(async () => {
    searchResults.value = await stockApi.searchStocks(q)
    showDropdown.value = searchResults.value.length > 0
  }, 300)
}

function goToStock(id: string): void {
  showDropdown.value = false
  searchQuery.value = ''
  router.push({ name: 'stock-detail', params: { id } })
}

// 導覽項目
const navItems = [
  { name: 'home', label: '大盤', icon: '📊' },
  { name: 'institutional', label: '法人', icon: '🏦' },
  { name: 'margin', label: '融資券', icon: '💰' },
  { name: 'screener', label: '選股', icon: '🔍' },
  { name: 'watchlist', label: '自選股', icon: '⭐' },
]
</script>

<template>
  <div class="flex min-h-screen bg-gray-50">
    <!-- Sidebar -->
    <aside class="fixed inset-y-0 left-0 z-30 w-16 flex flex-col items-center border-r border-gray-100 bg-white py-4 gap-2 md:w-20">
      <!-- Logo -->
      <router-link to="/" class="mb-4 text-center">
        <span class="block text-lg font-bold text-up">台</span>
        <span class="block text-lg font-bold text-gray-800">股</span>
      </router-link>

      <!-- Nav -->
      <nav class="flex flex-col gap-1 w-full px-2">
        <router-link
          v-for="item in navItems"
          :key="item.name"
          :to="{ name: item.name }"
          class="flex flex-col items-center gap-0.5 rounded-lg px-1 py-2 text-center text-xs transition-colors"
          :class="$route.name === item.name
            ? 'bg-up-soft text-up font-semibold'
            : 'text-gray-500 hover:bg-gray-100'"
        >
          <span class="text-xl">{{ item.icon }}</span>
          <span class="hidden md:block">{{ item.label }}</span>
        </router-link>
      </nav>

      <!-- 使用者頭像 -->
      <div class="mt-auto">
        <router-link v-if="isLoggedIn && user" to="/watchlist">
          <UserAvatar :avatar-url="user.avatarUrl" :nickname="user.nickname" size="sm" />
        </router-link>
        <router-link v-else to="/login" class="text-xs text-gray-400 hover:text-up">
          登入
        </router-link>
      </div>
    </aside>

    <!-- Main -->
    <div class="flex flex-1 flex-col pl-16 md:pl-20">
      <!-- Top bar -->
      <header class="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-gray-100 bg-white/90 px-4 backdrop-blur">
        <!-- 搜尋欄 -->
        <div class="relative flex-1 max-w-sm">
          <input
            :value="searchQuery"
            placeholder="搜尋股票代號或名稱…"
            class="w-full h-9 rounded-lg border border-gray-200 bg-gray-50 px-3 text-sm outline-none focus:border-up focus:ring-2 focus:ring-up/20"
            @input="onSearch(($event.target as HTMLInputElement).value)"
            @blur="setTimeout(() => showDropdown = false, 150)"
            @focus="showDropdown = searchResults.length > 0"
          >
          <!-- 搜尋下拉 -->
          <div
            v-if="showDropdown"
            class="absolute top-full left-0 right-0 mt-1 rounded-xl border border-gray-100 bg-white shadow-lg z-50"
          >
            <button
              v-for="s in searchResults"
              :key="s.id"
              class="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-gray-50"
              @click="goToStock(s.id)"
            >
              <span class="font-mono text-sm font-semibold text-gray-700">{{ s.id }}</span>
              <span class="text-sm text-gray-600">{{ s.name }}</span>
              <span class="ml-auto text-xs text-gray-400">{{ s.market }}</span>
            </button>
          </div>
        </div>
      </header>

      <!-- Page content -->
      <main class="flex-1 p-4 md:p-6">
        <RouterView />
      </main>
    </div>
  </div>
</template>
```

---

### Step 8｜AuthLayout.vue

```vue
<!-- apps/web/src/layouts/AuthLayout.vue -->
<template>
  <div class="flex min-h-screen items-center justify-center bg-gray-50 p-4">
    <div class="w-full max-w-sm">
      <!-- Logo -->
      <div class="mb-8 text-center">
        <h1 class="text-2xl font-bold text-gray-900">
          台<span class="text-up">股</span>盤後資料站
        </h1>
        <p class="mt-1 text-sm text-gray-400">每日盤後自動更新</p>
      </div>
      <RouterView />
    </div>
  </div>
</template>
```

---

## 驗收檢查

| 項目 | 方式 | 預期結果 |
|------|------|---------|
| 服務啟動 | `pnpm dev` | `http://localhost:3000` 正常顯示 |
| 路由導覽 | 點擊側邊欄各項目 | 正確導向對應頁面 |
| 搜尋欄 | 輸入「台積」 | 300ms 後顯示搜尋結果下拉 |
| Navigation Guard | 未登入訪問 /watchlist | 導向 /login |
| 已登入訪問 /login | 已登入狀態 | 導向首頁 |
| document.title | 進入個股頁 | title 更新為「個股詳情 — 台股盤後資料站」|
| AuthLayout | 訪問 /login | 置中卡片式 layout |

---

## 注意事項
- Router Navigation Guard 使用 `require()` 動態引入 store，避免 Pinia 未初始化的問題
- 搜尋欄使用 `@blur` + `setTimeout(150ms)` 避免點擊下拉項目前 dropdown 消失
- Vite proxy 讓開發時前端可直接呼叫後端 API，不需設定 CORS
- `pl-16 md:pl-20` 為 sidebar 寬度的補償 padding


---
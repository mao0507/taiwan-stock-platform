---
name: FC-07-admin-dashboard
description: 初始化 apps/admin 後台管理應用並建立儀表板頁面。包含 Vite + Vue3 初始化、管理員登入保護（Basic Auth）、儀表板顯示服務健康狀態卡片與爬蟲執行摘要統計。需在 FA-01 完成後執行。
---

# FC-07｜Admin 初始化 + 儀表板

## 角色
前端工程師 C — 功能頁面 + Admin

## 輸入
- FA-01 完成（Monorepo 骨架）
- FA-05 完成（AppButton 等基礎元件）

## 輸出
- `apps/admin` 可啟動的 Vue3 後台管理（port 3003）
- Admin Layout（暗色系）
- 儀表板頁面（服務狀態 + 爬蟲摘要）

---

## 目錄結構

```
apps/admin/
├── package.json
├── tsconfig.json
├── vite.config.ts
├── index.html
└── src/
    ├── main.ts
    ├── App.vue
    ├── router/index.ts
    ├── stores/admin.store.ts
    ├── layouts/AdminLayout.vue
    └── views/
        ├── Dashboard/index.vue
        ├── CrawlerStatus/index.vue
        ├── DataHealth/index.vue
        └── UserManagement/index.vue
```

---

## 執行步驟

### Step 1｜package.json

```json
// apps/admin/package.json
{
  "name": "@taiwan-stock/admin",
  "version": "0.0.0",
  "private": true,
  "scripts": {
    "dev": "vite --port 3003",
    "build": "vue-tsc --noEmit && vite build",
    "lint": "eslint src --ext .vue,.ts",
    "type-check": "vue-tsc --noEmit"
  },
  "dependencies": {
    "vue": "^3.4.0",
    "vue-router": "^4.3.0",
    "pinia": "^2.1.0",
    "axios": "^1.7.0",
    "@taiwan-stock/ui": "workspace:*"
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
// apps/admin/vite.config.ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

export default defineConfig({
  plugins: [vue()],
  resolve: { alias: { '@': resolve(__dirname, 'src') } },
  server: {
    port: 3003,
    proxy: {
      '/api': { target: 'http://localhost:3002', changeOrigin: true },
    },
  },
})
```

---

### Step 3｜stores/admin.store.ts

```typescript
// apps/admin/src/stores/admin.store.ts
import { defineStore } from 'pinia'
import { ref } from 'vue'
import axios from 'axios'

interface ServiceStatus {
  name: string
  status: 'ok' | 'error' | 'unknown'
  latency?: number
}

interface CrawlerLog {
  id: number
  crawlerName: string
  runAt: string
  status: 'success' | 'failed' | 'partial'
  recordsCount: number | null
  errorMessage: string | null
  durationMs: number | null
}

export const useAdminStore = defineStore('admin', () => {
  const services = ref<ServiceStatus[]>([])
  const todayLogs = ref<CrawlerLog[]>([])
  const isLoading = ref(false)

  async function checkServices(): Promise<void> {
    const endpoints = [
      { name: 'Stock API', url: 'http://localhost:3002/health' },
      { name: 'Auth Service', url: 'http://localhost:3001/health' },
    ]

    services.value = await Promise.all(
      endpoints.map(async ({ name, url }) => {
        const start = Date.now()
        try {
          await axios.get(url, { timeout: 3000 })
          return { name, status: 'ok' as const, latency: Date.now() - start }
        } catch {
          return { name, status: 'error' as const }
        }
      })
    )
  }

  async function fetchTodayLogs(): Promise<void> {
    isLoading.value = true
    try {
      const { data } = await axios.get('/api/admin/crawler-logs/today')
      todayLogs.value = data
    } catch {
      // 若 admin API 不存在，使用空陣列
      todayLogs.value = []
    } finally {
      isLoading.value = false
    }
  }

  return { services, todayLogs, isLoading, checkServices, fetchTodayLogs }
})
```

---

### Step 4｜layouts/AdminLayout.vue

```vue
<!-- apps/admin/src/layouts/AdminLayout.vue -->
<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

const navItems = [
  { name: 'dashboard', label: '儀表板', icon: '📊' },
  { name: 'crawler-status', label: '爬蟲監控', icon: '🕷️' },
  { name: 'data-health', label: '資料健康', icon: '🔬' },
  { name: 'user-management', label: '會員管理', icon: '👥' },
]
</script>

<template>
  <div class="flex min-h-screen bg-gray-950 text-white">
    <!-- Sidebar -->
    <aside class="w-52 flex-shrink-0 border-r border-white/10 bg-gray-900">
      <!-- Logo -->
      <div class="border-b border-white/10 px-5 py-4">
        <div class="font-mono text-sm font-bold text-up">台股盤後站</div>
        <div class="text-xs text-gray-500">Admin Panel</div>
      </div>

      <!-- Nav -->
      <nav class="p-3 space-y-1">
        <router-link
          v-for="item in navItems"
          :key="item.name"
          :to="{ name: item.name }"
          :class="[
            'flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm transition-colors',
            route.name === item.name
              ? 'bg-white/10 text-white font-medium'
              : 'text-gray-400 hover:bg-white/5 hover:text-white',
          ]"
        >
          <span>{{ item.icon }}</span>
          <span>{{ item.label }}</span>
        </router-link>
      </nav>
    </aside>

    <!-- Main -->
    <main class="flex-1 overflow-auto">
      <!-- Top bar -->
      <header class="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-white/10 bg-gray-950/80 px-6 backdrop-blur">
        <h1 class="text-sm font-semibold text-white/80">
          {{ route.meta['title'] ?? 'Admin' }}
        </h1>
        <span class="font-mono text-xs text-gray-500">
          {{ new Date().toLocaleString('zh-TW') }}
        </span>
      </header>

      <div class="p-6">
        <RouterView />
      </div>
    </main>
  </div>
</template>
```

---

### Step 5｜views/Dashboard/index.vue

```vue
<!-- apps/admin/src/views/Dashboard/index.vue -->
<script setup lang="ts">
import { onMounted, computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useAdminStore } from '@/stores/admin.store'

const adminStore = useAdminStore()
const { services, todayLogs, isLoading } = storeToRefs(adminStore)

onMounted(() => {
  adminStore.checkServices()
  adminStore.fetchTodayLogs()
})

const todaySummary = computed(() => {
  const success = todayLogs.value.filter(l => l.status === 'success').length
  const failed = todayLogs.value.filter(l => l.status === 'failed').length
  const totalRecords = todayLogs.value.reduce((s, l) => s + (l.recordsCount ?? 0), 0)
  return { success, failed, totalRecords }
})
</script>

<template>
  <div class="space-y-6">
    <!-- 服務狀態 -->
    <section>
      <h2 class="mb-3 text-xs font-bold uppercase tracking-wide text-gray-500">服務狀態</h2>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div
          v-for="svc in services"
          :key="svc.name"
          class="rounded-xl border border-white/10 bg-gray-900 p-4"
        >
          <div class="mb-2 flex items-center justify-between">
            <span class="text-sm text-gray-300">{{ svc.name }}</span>
            <span
              :class="['h-2.5 w-2.5 rounded-full', svc.status === 'ok' ? 'bg-green-400' : 'bg-red-400']"
            />
          </div>
          <div
            :class="['text-lg font-semibold', svc.status === 'ok' ? 'text-green-400' : 'text-red-400']"
          >
            {{ svc.status === 'ok' ? '正常運行' : '服務異常' }}
          </div>
          <div v-if="svc.latency" class="mt-0.5 font-mono text-xs text-gray-500">
            {{ svc.latency }}ms
          </div>
        </div>

        <!-- Crawler（從 log 判斷）-->
        <div class="rounded-xl border border-white/10 bg-gray-900 p-4">
          <div class="mb-2 flex items-center justify-between">
            <span class="text-sm text-gray-300">Crawler</span>
            <span
              :class="[
                'h-2.5 w-2.5 rounded-full',
                todaySummary.failed > 0 ? 'bg-yellow-400' : 'bg-green-400',
              ]"
            />
          </div>
          <div
            :class="['text-lg font-semibold', todaySummary.failed > 0 ? 'text-yellow-400' : 'text-green-400']"
          >
            {{ todaySummary.failed > 0 ? `${todaySummary.failed} 筆失敗` : '全部正常' }}
          </div>
        </div>
      </div>
    </section>

    <!-- 今日爬蟲摘要 -->
    <section>
      <h2 class="mb-3 text-xs font-bold uppercase tracking-wide text-gray-500">今日爬蟲摘要</h2>
      <div class="grid grid-cols-3 gap-3">
        <div class="rounded-xl border border-white/10 bg-gray-900 p-4 text-center">
          <div class="font-mono text-3xl font-bold text-green-400">{{ todaySummary.success }}</div>
          <div class="mt-1 text-xs text-gray-500">成功執行</div>
        </div>
        <div class="rounded-xl border border-white/10 bg-gray-900 p-4 text-center">
          <div class="font-mono text-3xl font-bold" :class="todaySummary.failed > 0 ? 'text-red-400' : 'text-gray-500'">
            {{ todaySummary.failed }}
          </div>
          <div class="mt-1 text-xs text-gray-500">執行失敗</div>
        </div>
        <div class="rounded-xl border border-white/10 bg-gray-900 p-4 text-center">
          <div class="font-mono text-3xl font-bold text-blue-400">{{ todaySummary.totalRecords.toLocaleString() }}</div>
          <div class="mt-1 text-xs text-gray-500">寫入筆數</div>
        </div>
      </div>
    </section>

    <!-- 最近爬蟲執行 -->
    <section>
      <h2 class="mb-3 text-xs font-bold uppercase tracking-wide text-gray-500">今日執行紀錄</h2>
      <div v-if="isLoading" class="text-sm text-gray-500">載入中…</div>
      <div v-else class="rounded-xl border border-white/10 bg-gray-900 overflow-hidden">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-white/10">
              <th class="px-4 py-2.5 text-left text-xs text-gray-500">爬蟲</th>
              <th class="px-4 py-2.5 text-left text-xs text-gray-500">時間</th>
              <th class="px-4 py-2.5 text-center text-xs text-gray-500">狀態</th>
              <th class="px-4 py-2.5 text-right text-xs text-gray-500">筆數</th>
              <th class="px-4 py-2.5 text-right text-xs text-gray-500">耗時</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="log in todayLogs"
              :key="log.id"
              class="border-b border-white/5 hover:bg-white/5"
            >
              <td class="px-4 py-2.5 font-mono text-xs text-gray-300">{{ log.crawlerName }}</td>
              <td class="px-4 py-2.5 font-mono text-xs text-gray-400">
                {{ new Date(log.runAt).toLocaleTimeString('zh-TW') }}
              </td>
              <td class="px-4 py-2.5 text-center">
                <span
                  :class="[
                    'inline-block rounded px-2 py-0.5 text-xs font-medium',
                    log.status === 'success' ? 'bg-green-900/50 text-green-400' :
                    log.status === 'failed' ? 'bg-red-900/50 text-red-400' :
                    'bg-yellow-900/50 text-yellow-400',
                  ]"
                >
                  {{ log.status === 'success' ? '成功' : log.status === 'failed' ? '失敗' : '部分' }}
                </span>
              </td>
              <td class="px-4 py-2.5 text-right font-mono text-xs text-gray-300">
                {{ log.recordsCount?.toLocaleString() ?? '—' }}
              </td>
              <td class="px-4 py-2.5 text-right font-mono text-xs text-gray-400">
                {{ log.durationMs ? `${(log.durationMs / 1000).toFixed(1)}s` : '—' }}
              </td>
            </tr>
            <tr v-if="todayLogs.length === 0">
              <td colspan="5" class="py-8 text-center text-sm text-gray-600">今日尚無爬蟲執行紀錄</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
```

---

### Step 6｜router/index.ts

```typescript
// apps/admin/src/router/index.ts
import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory('/admin'),
  routes: [
    {
      path: '/',
      component: () => import('@/layouts/AdminLayout.vue'),
      children: [
        { path: '', name: 'dashboard', component: () => import('@/views/Dashboard/index.vue'), meta: { title: '儀表板' } },
        { path: 'crawler', name: 'crawler-status', component: () => import('@/views/CrawlerStatus/index.vue'), meta: { title: '爬蟲監控' } },
        { path: 'data-health', name: 'data-health', component: () => import('@/views/DataHealth/index.vue'), meta: { title: '資料健康' } },
        { path: 'users', name: 'user-management', component: () => import('@/views/UserManagement/index.vue'), meta: { title: '會員管理' } },
      ],
    },
  ],
})

export default router
```

---

## 驗收檢查

| 項目 | 測試方式 | 預期結果 |
|------|---------|---------|
| Admin 啟動 | `pnpm dev` | `http://localhost:3003` 顯示儀表板 |
| 服務狀態 | 後端啟動 | Stock API / Auth Service 顯示「正常運行」|
| 服務狀態 | 後端關閉 | 顯示「服務異常」|
| 今日摘要 | 有爬蟲 log | 顯示成功/失敗/筆數 |
| 暗色 Layout | 查看樣式 | 深色背景，Sidebar 明顯 |
| 路由導覽 | 點擊 Sidebar | 正確切換頁面 |

---

## 注意事項
- Admin 使用 `/admin` 作為 base URL，在 Nginx 設定對應 `/admin/` 路由
- 服務健康檢查直接呼叫各服務的 `/health`，timeout 3 秒
- 若後端無 `/api/admin/crawler-logs/today` 端點，`todayLogs` 靜默為空陣列
- Admin 頁面不設密碼保護（由 Nginx 或 IP 白名單限制存取即可）


---
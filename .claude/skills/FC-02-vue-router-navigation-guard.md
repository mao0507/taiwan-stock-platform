---
name: FC-02-vue-router-navigation-guard
description: 建立 apps/web 的 Vue Router 完整路由設定與 Navigation Guard。包含所有頁面路由定義、requiresAuth meta 保護、已登入跳過登入頁、記憶 redirect URL、document.title 更新、scrollBehavior。需在 FC-01 完成後執行。
---

# FC-02｜Vue Router + Navigation Guard

## 角色
前端工程師 C — 功能頁面 + Admin

## 輸入
- FC-01 完成（useAuthStore）
- FB-05 完成（apps/web 骨架，已有 router/index.ts 骨架）

## 輸出
- `src/router/index.ts` 完整路由設定（更新 FB-05 的骨架版本）

---

## 執行步驟

### Step 1｜router/index.ts（完整版）

```typescript
// apps/web/src/router/index.ts
import {
  createRouter, createWebHistory,
  type RouteRecordRaw, type NavigationGuardNext,
  type RouteLocationNormalized,
} from 'vue-router'

// ── 路由定義 ──
const routes: RouteRecordRaw[] = [
  // DefaultLayout 下的頁面
  {
    path: '/',
    component: () => import('@/layouts/DefaultLayout.vue'),
    children: [
      {
        path: '',
        name: 'home',
        component: () => import('@/views/Home/index.vue'),
        meta: { title: '大盤總覽' },
      },
      {
        path: 'stocks/:id',
        name: 'stock-detail',
        component: () => import('@/views/Stock/index.vue'),
        meta: { title: '個股詳情' },
      },
      {
        path: 'institutional',
        name: 'institutional',
        component: () => import('@/views/Institutional/index.vue'),
        meta: { title: '法人動向' },
      },
      {
        path: 'margin',
        name: 'margin',
        component: () => import('@/views/Margin/index.vue'),
        meta: { title: '融資融券' },
      },
      {
        path: 'screener',
        name: 'screener',
        component: () => import('@/views/Screener/index.vue'),
        meta: { title: '選股篩選器' },
      },
      {
        path: 'watchlist',
        name: 'watchlist',
        component: () => import('@/views/Watchlist/index.vue'),
        meta: { title: '自選股', requiresAuth: true },
      },
    ],
  },

  // AuthLayout 下的頁面（無 sidebar）
  {
    path: '/',
    component: () => import('@/layouts/AuthLayout.vue'),
    children: [
      {
        path: 'login',
        name: 'login',
        component: () => import('@/views/Auth/Login.vue'),
        meta: { title: '登入', guestOnly: true },
      },
      {
        path: 'register',
        name: 'register',
        component: () => import('@/views/Auth/Register.vue'),
        meta: { title: '註冊', guestOnly: true },
      },
      {
        path: 'auth/callback',
        name: 'auth-callback',
        component: () => import('@/views/Auth/Callback.vue'),
        meta: { title: '登入中…' },
      },
    ],
  },

  // 404 fallback
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/views/NotFound.vue'),
    meta: { title: '頁面不存在' },
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(_to, _from, savedPosition) {
    if (savedPosition) return savedPosition
    return { top: 0, behavior: 'smooth' }
  },
})

// ── Navigation Guard ──
router.beforeEach(async (
  to: RouteLocationNormalized,
  _from: RouteLocationNormalized,
  next: NavigationGuardNext,
) => {
  // 動態 import 避免循環依賴（Pinia 需在 app 初始化後才可用）
  const { useAuthStore } = await import('@/stores/auth.store')
  const authStore = useAuthStore()

  // 需要登入的頁面
  if (to.meta['requiresAuth'] && !authStore.isLoggedIn) {
    next({ name: 'login', query: { redirect: to.fullPath } })
    return
  }

  // 已登入不能訪問登入/註冊頁（guestOnly）
  if (to.meta['guestOnly'] && authStore.isLoggedIn) {
    next({ name: 'home' })
    return
  }

  next()
})

// ── 更新 document.title ──
const APP_NAME = '台股盤後資料站'

router.afterEach((to) => {
  const title = to.meta['title'] as string | undefined
  document.title = title ? `${title} — ${APP_NAME}` : APP_NAME
})

export default router
```

---

### Step 2｜views/NotFound.vue

```vue
<!-- apps/web/src/views/NotFound.vue -->
<script setup lang="ts">
import { useRouter } from 'vue-router'
const router = useRouter()
</script>

<template>
  <div class="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
    <div class="text-6xl">📊</div>
    <h1 class="text-2xl font-bold text-gray-800">找不到此頁面</h1>
    <p class="text-sm text-gray-400">您訪問的頁面不存在或已移除</p>
    <button
      class="mt-2 rounded-lg bg-up px-6 py-2.5 text-sm font-medium text-white hover:bg-up/90"
      @click="router.push('/')"
    >
      回到首頁
    </button>
  </div>
</template>
```

---

## 路由結構總覽

| 路徑 | 名稱 | 說明 | 保護 |
|------|------|------|------|
| `/` | home | 大盤總覽 | 公開 |
| `/stocks/:id` | stock-detail | 個股詳情 | 公開 |
| `/institutional` | institutional | 法人動向 | 公開 |
| `/margin` | margin | 融資融券 | 公開 |
| `/screener` | screener | 選股篩選器 | 公開 |
| `/watchlist` | watchlist | 自選股 | 🔒 requiresAuth |
| `/login` | login | 登入 | 👤 guestOnly |
| `/register` | register | 註冊 | 👤 guestOnly |
| `/auth/callback` | auth-callback | Google OAuth 回調 | 公開 |
| `/*` | not-found | 404 | 公開 |

---

## 驗收檢查

| 項目 | 測試方式 | 預期結果 |
|------|---------|---------|
| 未登入訪問 `/watchlist` | 直接輸入 URL | 導向 `/login?redirect=/watchlist` |
| 登入後自動 redirect | 登入後 | 導向 `/watchlist` |
| 已登入訪問 `/login` | 已登入狀態訪問 | 導向首頁 |
| 404 頁面 | 訪問 `/not-exist` | 顯示 404 元件 |
| document.title | 訪問法人動向頁 | `法人動向 — 台股盤後資料站` |
| scrollBehavior | 頁面切換 | 捲動至頂部 |

---

## 注意事項
- `beforeEach` 使用 `await import()` 動態引入 store，避免 Pinia 在 router 初始化前被使用
- `guestOnly` meta 確保已登入使用者不會看到登入頁（自動導回首頁）
- redirect URL 存在 query string（`?redirect=/watchlist`），登入後由 Auth/Callback 頁面讀取並導向
- `scrollBehavior` 的 `savedPosition` 支援瀏覽器上/下一頁時恢復捲動位置


---
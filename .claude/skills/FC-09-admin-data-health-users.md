---
name: FC-09-admin-data-health-users
description: 建立 Admin 資料健康檢查頁（DataHealth）與會員管理頁（UserManagement）。資料健康頁顯示各資料表最新資料日期、缺漏交易日偵測。會員管理頁顯示使用者列表、停用/啟用帳號。需在 FC-07 完成後執行。
---

# FC-09｜Admin 資料健康 + 會員管理

## 角色
前端工程師 C — 功能頁面 + Admin

## 輸入
- FC-07 完成（Admin 骨架、AdminLayout）

## 輸出
- `apps/admin/src/views/DataHealth/index.vue`
- `apps/admin/src/views/UserManagement/index.vue`

---

## 執行步驟

### Step 1｜views/DataHealth/index.vue

```vue
<!-- apps/admin/src/views/DataHealth/index.vue -->
<script setup lang="ts">
import { ref, onMounted } from 'vue'
import axios from 'axios'

interface TableHealth {
  tableName: string
  label: string
  latestDate: string | null
  expectedDate: string
  isHealthy: boolean
  missingDays: number
}

const tableHealth = ref<TableHealth[]>([])
const missingDays = ref<string[]>([])
const isLoading = ref(false)

// 預期各資料表今日應有資料
const TABLE_CONFIG = [
  { tableName: 'daily_quotes', label: '每日行情' },
  { tableName: 'market_index', label: '大盤指數' },
  { tableName: 'institutional_trading', label: '三大法人' },
  { tableName: 'margin_trading', label: '融資融券' },
  { tableName: 'sector_performance', label: '類股指數' },
  { tableName: 'news', label: '新聞資料' },
]

async function fetchHealth(): Promise<void> {
  isLoading.value = true
  try {
    const { data } = await axios.get<{
      tables: TableHealth[]
      missingTradingDays: string[]
    }>('/api/admin/data-health')
    tableHealth.value = data.tables
    missingDays.value = data.missingTradingDays
  } catch {
    // 模擬資料（API 不存在時）
    const today = new Date().toISOString().split('T')[0]!
    tableHealth.value = TABLE_CONFIG.map(t => ({
      ...t,
      latestDate: null,
      expectedDate: today,
      isHealthy: false,
      missingDays: 0,
    }))
    missingDays.value = []
  } finally {
    isLoading.value = false
  }
}

onMounted(fetchHealth)

function daysBehind(latest: string | null, expected: string): number {
  if (!latest) return 999
  const diff = new Date(expected).getTime() - new Date(latest).getTime()
  return Math.floor(diff / 86_400_000)
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div />
      <button
        class="rounded-lg border border-white/10 bg-gray-900 px-3 py-1.5 text-xs text-gray-400 hover:text-white"
        @click="fetchHealth"
      >↻ 重新檢查</button>
    </div>

    <!-- 各資料表最新日期 -->
    <section>
      <h2 class="mb-3 text-xs font-bold uppercase tracking-wide text-gray-500">資料表健康狀態</h2>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div
          v-for="t in tableHealth"
          :key="t.tableName"
          :class="[
            'rounded-xl border p-4',
            t.isHealthy ? 'border-green-900/50 bg-green-950/30' : 'border-red-900/50 bg-red-950/30',
          ]"
        >
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-white">{{ t.label }}</span>
            <span :class="['text-lg', t.isHealthy ? '✅' : '❌']">
              {{ t.isHealthy ? '✅' : '❌' }}
            </span>
          </div>
          <div class="mt-2">
            <div class="font-mono text-xs text-gray-400">
              最新：<span :class="t.isHealthy ? 'text-green-400' : 'text-red-400'">
                {{ t.latestDate ?? '無資料' }}
              </span>
            </div>
            <div v-if="!t.isHealthy && t.latestDate" class="mt-0.5 font-mono text-xs text-red-400">
              落後 {{ daysBehind(t.latestDate, t.expectedDate) }} 天
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 缺漏交易日 -->
    <section>
      <h2 class="mb-3 text-xs font-bold uppercase tracking-wide text-gray-500">
        缺漏交易日
        <span v-if="missingDays.length" class="ml-2 rounded-full bg-red-900/50 px-2 py-0.5 text-xs text-red-400">
          {{ missingDays.length }} 天
        </span>
      </h2>
      <div class="rounded-xl border border-white/10 bg-gray-900 p-4">
        <div v-if="isLoading" class="text-sm text-gray-500">檢查中…</div>
        <div v-else-if="missingDays.length === 0" class="text-sm text-green-400">
          ✓ 近 30 個交易日資料完整
        </div>
        <div v-else class="space-y-1">
          <p class="mb-2 text-xs text-gray-500">以下交易日缺少 daily_quotes 資料：</p>
          <div class="flex flex-wrap gap-2">
            <span
              v-for="d in missingDays"
              :key="d"
              class="rounded bg-red-900/40 px-2 py-1 font-mono text-xs text-red-300"
            >{{ d }}</span>
          </div>
          <p class="mt-3 text-xs text-gray-500">
            可使用補爬指令：<code class="rounded bg-gray-800 px-1.5 py-0.5 text-gray-300">
              uv run python scripts/backfill.py --crawler twse_daily --date YYYY-MM-DD
            </code>
          </p>
        </div>
      </div>
    </section>
  </div>
</template>
```

---

### Step 2｜views/UserManagement/index.vue

```vue
<!-- apps/admin/src/views/UserManagement/index.vue -->
<script setup lang="ts">
import { ref, onMounted } from 'vue'
import axios from 'axios'

interface AdminUser {
  id: string
  email: string
  nickname: string
  authProvider: string
  isActive: boolean
  createdAt: string
}

const users = ref<AdminUser[]>([])
const isLoading = ref(false)
const toggleLoading = ref<string | null>(null)
const searchQuery = ref('')

async function fetchUsers(): Promise<void> {
  isLoading.value = true
  try {
    const { data } = await axios.get<AdminUser[]>('/api/admin/users')
    users.value = data
  } catch {
    users.value = []
  } finally {
    isLoading.value = false
  }
}

async function toggleUserStatus(userId: string, currentActive: boolean): Promise<void> {
  if (!confirm(`確定要${currentActive ? '停用' : '啟用'}此帳號？`)) return
  toggleLoading.value = userId
  try {
    await axios.patch(`/api/admin/users/${userId}`, { isActive: !currentActive })
    const user = users.value.find(u => u.id === userId)
    if (user) user.isActive = !currentActive
  } catch {
    alert('操作失敗')
  } finally {
    toggleLoading.value = null
  }
}

const filteredUsers = () =>
  users.value.filter(u =>
    u.email.includes(searchQuery.value) ||
    u.nickname.includes(searchQuery.value)
  )

onMounted(fetchUsers)

function providerLabel(p: string): string {
  return { local: '一般', google: 'Google', both: '兩者' }[p] ?? p
}
</script>

<template>
  <div class="space-y-4">
    <!-- 搜尋 + 統計 -->
    <div class="flex items-center gap-3">
      <input
        v-model="searchQuery"
        placeholder="搜尋 email 或暱稱…"
        class="h-9 rounded-lg border border-white/10 bg-gray-900 px-3 text-sm text-white placeholder-gray-600 outline-none focus:border-white/30"
      >
      <span class="text-sm text-gray-500">
        共 <strong class="text-white">{{ users.length }}</strong> 位會員
        （活躍 {{ users.filter(u => u.isActive).length }}）
      </span>
    </div>

    <!-- 使用者列表 -->
    <div class="rounded-xl border border-white/10 bg-gray-900 overflow-hidden">
      <div v-if="isLoading" class="py-8 text-center text-sm text-gray-500">載入中…</div>
      <table v-else class="w-full text-sm">
        <thead>
          <tr class="border-b border-white/10">
            <th class="px-4 py-2.5 text-left text-xs text-gray-500">Email</th>
            <th class="px-4 py-2.5 text-left text-xs text-gray-500">暱稱</th>
            <th class="px-4 py-2.5 text-center text-xs text-gray-500">登入方式</th>
            <th class="px-4 py-2.5 text-center text-xs text-gray-500">狀態</th>
            <th class="px-4 py-2.5 text-left text-xs text-gray-500">註冊時間</th>
            <th class="px-4 py-2.5 text-center text-xs text-gray-500">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="user in filteredUsers()"
            :key="user.id"
            :class="['border-b border-white/5', !user.isActive && 'opacity-50']"
          >
            <td class="px-4 py-2.5 text-gray-300">{{ user.email }}</td>
            <td class="px-4 py-2.5 text-gray-400">{{ user.nickname }}</td>
            <td class="px-4 py-2.5 text-center">
              <span class="rounded bg-gray-800 px-2 py-0.5 text-xs text-gray-400">
                {{ providerLabel(user.authProvider) }}
              </span>
            </td>
            <td class="px-4 py-2.5 text-center">
              <span :class="['font-semibold text-xs', user.isActive ? 'text-green-400' : 'text-gray-600']">
                {{ user.isActive ? '活躍' : '已停用' }}
              </span>
            </td>
            <td class="px-4 py-2.5 font-mono text-xs text-gray-500">
              {{ new Date(user.createdAt).toLocaleDateString('zh-TW') }}
            </td>
            <td class="px-4 py-2.5 text-center">
              <button
                :disabled="toggleLoading === user.id"
                :class="[
                  'rounded px-2 py-1 text-xs font-medium disabled:opacity-30',
                  user.isActive
                    ? 'text-red-400 hover:bg-red-900/30'
                    : 'text-green-400 hover:bg-green-900/30',
                ]"
                @click="toggleUserStatus(user.id, user.isActive)"
              >
                {{ toggleLoading === user.id ? '處理中' : user.isActive ? '停用' : '啟用' }}
              </button>
            </td>
          </tr>
          <tr v-if="!filteredUsers().length">
            <td colspan="6" class="py-8 text-center text-sm text-gray-600">
              {{ searchQuery ? '無符合搜尋結果' : '目前沒有會員' }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
```

---

## 驗收檢查

### 資料健康頁

| 項目 | 測試案例 | 預期結果 |
|------|---------|---------|
| 資料表卡片 | 有最新資料 | 綠色邊框 ✅ |
| 資料表卡片 | 落後 1 天 | 紅色邊框 ❌ + 「落後 1 天」|
| 缺漏交易日 | 無缺漏 | 顯示「✓ 近 30 個交易日資料完整」|
| 缺漏交易日 | 有缺漏 | 顯示缺漏日期紅色 badge + 補爬指令 |
| 重新檢查 | 點擊按鈕 | 重新呼叫 API |

### 會員管理頁

| 項目 | 測試案例 | 預期結果 |
|------|---------|---------|
| 會員列表 | 有會員資料 | 顯示 email、暱稱、登入方式 |
| 搜尋 | 輸入 email | 即時過濾結果 |
| 停用帳號 | 點擊停用 | confirm dialog，確認後該行 opacity 降低 |
| 啟用帳號 | 點擊啟用 | 恢復正常顯示 |
| 統計 | 查看頂部 | 顯示總人數與活躍人數 |

---

## 前端 C 完成後總覽（FC-01 ~ FC-09）

| Agent | 說明 |
|-------|------|
| FC-01 | Pinia stores（Auth / Market / Stock / Watchlist）|
| FC-02 | Vue Router + Navigation Guard |
| FC-03 | 融資融券頁（排行 + 高券資比）|
| FC-04 | 選股篩選器頁（Zod 驗證 + CSV 匯出）|
| FC-05 | 自選股頁（報價 + 新聞 + 移除/備註 Modal）|
| FC-06 | 登入 / 註冊 / Google Callback 頁 |
| FC-07 | Admin 初始化 + 儀表板（暗色系）|
| FC-08 | Admin 爬蟲監控（狀態 + 趨勢圖 + 手動觸發）|
| FC-09 | Admin 資料健康 + 會員管理 |

---

## 注意事項
- 資料健康頁的「缺漏交易日」只偵測 `daily_quotes` 表，是最重要的資料表
- 補爬指令直接顯示在頁面上，讓管理員複製貼上執行
- 會員搜尋是純前端過濾（`filteredUsers()`），不需 API 支援
- 停用帳號使用軟刪除（`isActive = false`），可再啟用
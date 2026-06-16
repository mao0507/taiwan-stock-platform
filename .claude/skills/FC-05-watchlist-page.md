---
name: FC-05-watchlist-page
description: 建立自選股頁面（views/Watchlist/index.vue），顯示追蹤清單含最新報價與漲跌幅、每檔股票最新新聞、移除自選股確認對話框、備註編輯功能。需在 FC-01 完成後執行，需登入才可訪問。
---

# FC-05｜自選股頁

## 角色
前端工程師 C — 功能頁面 + Admin

## 輸入
- FC-01 完成（useWatchlistStore）
- FA-06 完成（StockPriceTag、DataTable）
- FA-07 完成（NewsCard）

## 輸出
- `apps/web/src/views/Watchlist/index.vue` 完整自選股頁（需登入）

---

## 執行步驟

### Step 1｜views/Watchlist/index.vue

```vue
<!-- apps/web/src/views/Watchlist/index.vue -->
<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useWatchlistStore } from '@/stores/watchlist.store'
import { stockApi } from '@taiwan-stock/api-client'
import type { WatchlistItem, StockLatestQuote, NewsItem } from '@taiwan-stock/types'
import {
  StockPriceTag, AppButton, AppModal, AppInput,
  LoadingSkeleton, EmptyState, NewsCard,
} from '@taiwan-stock/ui'

const router = useRouter()
const watchlistStore = useWatchlistStore()
const { watchlist, isLoading } = storeToRefs(watchlistStore)

// 各股票最新報價
const quotesMap = ref<Record<string, StockLatestQuote>>({})
// 各股票最新一則新聞
const newsMap = ref<Record<string, NewsItem | null>>({})
const loadingQuotes = ref(false)

// 移除確認 Dialog
const removeTarget = ref<string | null>(null)
const removeLoading = ref(false)

// 備註編輯 Dialog
const editTarget = ref<WatchlistItem | null>(null)
const editNote = ref('')
const editLoading = ref(false)

onMounted(async () => {
  await watchlistStore.fetchWatchlist()
  await loadQuotesAndNews()
})

async function loadQuotesAndNews(): Promise<void> {
  if (!watchlist.value.length) return
  loadingQuotes.value = true
  try {
    // 並行載入所有股票的報價與新聞
    await Promise.allSettled(
      watchlist.value.map(async (item) => {
        const [stock, news] = await Promise.allSettled([
          stockApi.getStockDetail(item.stockId),
          stockApi.getStockNews(item.stockId, { limit: 1 }),
        ])
        if (stock.status === 'fulfilled') {
          quotesMap.value[item.stockId] = stock.value
        }
        if (news.status === 'fulfilled' && news.value.items.length > 0) {
          newsMap.value[item.stockId] = news.value.items[0] ?? null
        } else {
          newsMap.value[item.stockId] = null
        }
      })
    )
  } finally {
    loadingQuotes.value = false
  }
}

async function confirmRemove(): Promise<void> {
  if (!removeTarget.value) return
  removeLoading.value = true
  try {
    await watchlistStore.remove(removeTarget.value)
    delete quotesMap.value[removeTarget.value]
    delete newsMap.value[removeTarget.value]
    removeTarget.value = null
  } catch {
    alert('移除失敗，請稍後再試')
  } finally {
    removeLoading.value = false
  }
}

function openEdit(item: WatchlistItem): void {
  editTarget.value = item
  editNote.value = item.note ?? ''
}

async function saveNote(): Promise<void> {
  if (!editTarget.value) return
  editLoading.value = true
  try {
    await watchlistStore.updateNote(editTarget.value.stockId, editNote.value || null)
    editTarget.value = null
  } catch {
    alert('儲存失敗，請稍後再試')
  } finally {
    editLoading.value = false
  }
}

function goToStock(id: string): void {
  router.push({ name: 'stock-detail', params: { id } })
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-xl font-bold text-gray-900">自選股</h1>
      <span class="text-sm text-gray-400">{{ watchlist.length }} 支追蹤中</span>
    </div>

    <!-- Loading -->
    <div v-if="isLoading" class="space-y-3">
      <LoadingSkeleton v-for="i in 4" :key="i" type="card" />
    </div>

    <!-- 空狀態 -->
    <EmptyState
      v-else-if="!isLoading && watchlist.length === 0"
      title="還沒有追蹤任何股票"
      description="在個股頁點擊「加入自選」開始追蹤"
      icon="star"
    >
      <template #action>
        <AppButton variant="outline" size="sm" @click="router.push('/')">
          前往探索
        </AppButton>
      </template>
    </EmptyState>

    <!-- 自選股列表 -->
    <div v-else class="space-y-4">
      <div
        v-for="item in watchlist"
        :key="item.stockId"
        class="rounded-xl border border-gray-100 bg-white shadow-sm transition-shadow hover:shadow"
      >
        <!-- 股票頭部 -->
        <div class="flex items-center gap-3 border-b border-gray-50 p-4">
          <!-- 代號 + 名稱（可點擊）-->
          <div
            class="flex cursor-pointer items-center gap-2 flex-1"
            @click="goToStock(item.stockId)"
          >
            <span class="font-mono text-sm font-bold text-blue-600 hover:underline">
              {{ item.stockId }}
            </span>
            <span class="font-medium text-gray-800">
              {{ quotesMap[item.stockId]?.name ?? '載入中…' }}
            </span>
          </div>

          <!-- 報價 -->
          <div class="text-right">
            <LoadingSkeleton v-if="loadingQuotes && !quotesMap[item.stockId]" type="text" :rows="1" />
            <StockPriceTag
              v-else-if="quotesMap[item.stockId]?.latestQuote"
              :price="quotesMap[item.stockId]!.latestQuote!.close"
              :change-pct="quotesMap[item.stockId]!.latestQuote!.changePct"
              size="sm"
            />
          </div>

          <!-- 操作按鈕 -->
          <div class="flex items-center gap-2 ml-2">
            <button
              class="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
              title="編輯備註"
              @click="openEdit(item)"
            >✏️</button>
            <button
              class="rounded-md p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-500"
              title="移除"
              @click="removeTarget = item.stockId"
            >🗑️</button>
          </div>
        </div>

        <!-- 備註 -->
        <div v-if="item.note" class="border-b border-gray-50 px-4 py-2">
          <span class="text-xs text-gray-400">備註：</span>
          <span class="text-xs text-gray-600">{{ item.note }}</span>
        </div>

        <!-- 最新一則新聞 -->
        <div class="px-2">
          <LoadingSkeleton v-if="loadingQuotes && !(item.stockId in newsMap)" type="list" :rows="1" />
          <NewsCard v-else-if="newsMap[item.stockId]" :news="newsMap[item.stockId]!" />
          <p v-else class="px-2 py-3 text-xs text-gray-300">暫無相關新聞</p>
        </div>
      </div>
    </div>

    <!-- 移除確認 Modal -->
    <AppModal
      :open="!!removeTarget"
      title="確認移除"
      size="sm"
      @close="removeTarget = null"
    >
      <p class="text-sm text-gray-600">
        確定要從自選股中移除
        <strong class="font-mono text-gray-900">{{ removeTarget }}</strong> 嗎？
      </p>
      <template #footer>
        <div class="flex justify-end gap-2">
          <AppButton variant="ghost" @click="removeTarget = null">取消</AppButton>
          <AppButton variant="destructive" :loading="removeLoading" @click="confirmRemove">
            確認移除
          </AppButton>
        </div>
      </template>
    </AppModal>

    <!-- 備註編輯 Modal -->
    <AppModal
      :open="!!editTarget"
      title="編輯備註"
      size="sm"
      @close="editTarget = null"
    >
      <div class="space-y-3">
        <p class="text-xs text-gray-400">
          {{ editTarget?.stockId }} 的備註（最多 200 字）
        </p>
        <AppInput
          v-model="editNote"
          placeholder="輸入備註，例：長期持有"
          :label="''"
        />
      </div>
      <template #footer>
        <div class="flex justify-end gap-2">
          <AppButton variant="ghost" @click="editTarget = null">取消</AppButton>
          <AppButton :loading="editLoading" @click="saveNote">儲存</AppButton>
        </div>
      </template>
    </AppModal>
  </div>
</template>
```

---

## 驗收檢查

| 項目 | 測試案例 | 預期結果 |
|------|---------|---------|
| 空自選股 | 未加入任何股票 | EmptyState 含「前往探索」按鈕 |
| 自選股列表 | 有追蹤股票 | 顯示代號、名稱、收盤、漲跌幅 |
| 最新新聞 | 有相關新聞 | 顯示最新一則 NewsCard |
| 移除按鈕 | 點擊 🗑️ | 確認 Modal 彈出 |
| 確認移除 | Modal 點確認 | 股票從清單消失 |
| 取消移除 | Modal 點取消 | 清單不變 |
| 備註編輯 | 點擊 ✏️ | 編輯 Modal 彈出，顯示現有備註 |
| 儲存備註 | 輸入後點儲存 | 備註更新，Modal 關閉 |
| 清空備註 | 刪除內容後儲存 | 備註變為 null（不顯示備註列）|

---

## 注意事項
- `Promise.allSettled` 確保單一股票載入失敗不影響其他股票
- 報價 + 新聞並行載入（`Promise.allSettled` 內再用 `Promise.allSettled`）
- 移除後需同時清除 `quotesMap` 和 `newsMap` 的對應記錄，避免 stale data
- 備註送空字串時轉為 `null`（`editNote.value || null`），後端儲存為 null


---
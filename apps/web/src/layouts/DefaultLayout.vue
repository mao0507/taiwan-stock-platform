<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/stores/auth.store'
import { stockApi } from '@taiwan-stock/api-client'
import type { StockSearchItem } from '@taiwan-stock/types'
import { UserAvatar } from '@taiwan-stock/ui'

const router = useRouter()
const authStore = useAuthStore()
const { isLoggedIn, user } = storeToRefs(authStore)

const searchQuery = ref('')
const searchResults = ref<StockSearchItem[]>([])
const showDropdown = ref(false)
let debounceTimer: ReturnType<typeof setTimeout> | null = null

function onSearch(q: string): void {
  searchQuery.value = q
  if (debounceTimer) clearTimeout(debounceTimer)
  if (!q.trim()) { searchResults.value = []; showDropdown.value = false; return }
  debounceTimer = setTimeout(async () => {
    searchResults.value = await stockApi.searchStocks(q)
    showDropdown.value = searchResults.value.length > 0
  }, 300)
}

function onSearchBlur(): void {
  setTimeout(() => { showDropdown.value = false }, 150)
}

function goToStock(id: string): void {
  showDropdown.value = false
  searchQuery.value = ''
  void router.push({ name: 'stock-detail', params: { id } })
}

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
    <aside class="fixed inset-y-0 left-0 z-30 w-16 flex flex-col items-center border-r border-gray-100 bg-white py-4 gap-2 md:w-20">
      <router-link
        to="/"
        class="mb-4 text-center"
      >
        <span class="block text-lg font-bold text-up">台</span>
        <span class="block text-lg font-bold text-gray-800">股</span>
      </router-link>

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

      <div class="mt-auto">
        <router-link
          v-if="isLoggedIn && user"
          to="/watchlist"
        >
          <UserAvatar
            :avatar-url="user.avatarUrl"
            :nickname="user.nickname"
            size="sm"
          />
        </router-link>
        <router-link
          v-else
          to="/login"
          class="text-xs text-gray-400 hover:text-up"
        >
          登入
        </router-link>
      </div>
    </aside>

    <div class="flex flex-1 flex-col pl-16 md:pl-20">
      <header class="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-gray-100 bg-white/90 px-4 backdrop-blur">
        <div class="relative flex-1 max-w-sm">
          <input
            :value="searchQuery"
            placeholder="搜尋股票代號或名稱…"
            class="w-full h-9 rounded-lg border border-gray-200 bg-gray-50 px-3 text-sm outline-none focus:border-up focus:ring-2 focus:ring-up/20"
            @input="onSearch(($event.target as HTMLInputElement).value)"
            @blur="onSearchBlur"
            @focus="showDropdown = searchResults.length > 0"
          >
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

      <main class="flex-1 p-4 md:p-6">
        <RouterView />
      </main>
    </div>
  </div>
</template>

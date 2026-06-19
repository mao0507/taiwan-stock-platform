<script setup lang="ts">
import { useRoute } from 'vue-router'

const route = useRoute()

const navItems = [
  { name: 'dashboard', label: '儀表板', icon: '📊' },
  { name: 'crawler-status', label: '爬蟲監控', icon: '🕷️' },
  { name: 'data-health', label: '資料健康', icon: '🔬' },
  { name: 'user-management', label: '會員管理', icon: '👥' },
]
</script>

<template>
  <div class="flex min-h-screen bg-gray-950 text-white">
    <aside class="w-52 flex-shrink-0 border-r border-white/10 bg-gray-900">
      <div class="border-b border-white/10 px-5 py-4">
        <div
          class="font-mono text-sm font-bold"
          style="color:#E84747"
        >
          台股盤後站
        </div>
        <div class="text-xs text-gray-500">
          Admin Panel
        </div>
      </div>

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

    <main class="flex-1 overflow-auto">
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

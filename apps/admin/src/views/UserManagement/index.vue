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
    users.value = users.value.map(u =>
      u.id === userId ? { ...u, isActive: !currentActive } : u
    )
  } catch {
    alert('操作失敗')
  } finally {
    toggleLoading.value = null
  }
}

function filteredUsers(): AdminUser[] {
  return users.value.filter(u =>
    u.email.includes(searchQuery.value) ||
    u.nickname.includes(searchQuery.value)
  )
}

onMounted(() => { void fetchUsers() })

function providerLabel(p: string): string {
  return ({ local: '一般', google: 'Google', both: '兩者' } as Record<string, string>)[p] ?? p
}
</script>

<template>
  <div class="space-y-4">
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

    <div class="rounded-xl border border-white/10 bg-gray-900 overflow-hidden">
      <div
        v-if="isLoading"
        class="py-8 text-center text-sm text-gray-500"
      >
        載入中…
      </div>
      <table
        v-else
        class="w-full text-sm"
      >
        <thead>
          <tr class="border-b border-white/10">
            <th class="px-4 py-2.5 text-left text-xs text-gray-500">
              Email
            </th>
            <th class="px-4 py-2.5 text-left text-xs text-gray-500">
              暱稱
            </th>
            <th class="px-4 py-2.5 text-center text-xs text-gray-500">
              登入方式
            </th>
            <th class="px-4 py-2.5 text-center text-xs text-gray-500">
              狀態
            </th>
            <th class="px-4 py-2.5 text-left text-xs text-gray-500">
              註冊時間
            </th>
            <th class="px-4 py-2.5 text-center text-xs text-gray-500">
              操作
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="user in filteredUsers()"
            :key="user.id"
            :class="['border-b border-white/5', !user.isActive && 'opacity-50']"
          >
            <td class="px-4 py-2.5 text-gray-300">
              {{ user.email }}
            </td>
            <td class="px-4 py-2.5 text-gray-400">
              {{ user.nickname }}
            </td>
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
                  user.isActive ? 'text-red-400 hover:bg-red-900/30' : 'text-green-400 hover:bg-green-900/30',
                ]"
                @click="toggleUserStatus(user.id, user.isActive)"
              >
                {{ toggleLoading === user.id ? '處理中' : user.isActive ? '停用' : '啟用' }}
              </button>
            </td>
          </tr>
          <tr v-if="!filteredUsers().length">
            <td
              colspan="6"
              class="py-8 text-center text-sm text-gray-600"
            >
              {{ searchQuery ? '無符合搜尋結果' : '目前沒有會員' }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

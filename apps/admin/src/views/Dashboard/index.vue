<script setup lang="ts">
import { onMounted, computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useAdminStore } from '@/stores/admin.store'

const adminStore = useAdminStore()
const { services, todayLogs, isLoading } = storeToRefs(adminStore)

onMounted(() => {
  void adminStore.checkServices()
  void adminStore.fetchTodayLogs()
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
      <h2 class="mb-3 text-xs font-bold uppercase tracking-wide text-gray-500">
        服務狀態
      </h2>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div
          v-for="svc in services"
          :key="svc.name"
          class="rounded-xl border border-white/10 bg-gray-900 p-4"
        >
          <div class="mb-2 flex items-center justify-between">
            <span class="text-sm text-gray-300">{{ svc.name }}</span>
            <span :class="['h-2.5 w-2.5 rounded-full', svc.status === 'ok' ? 'bg-green-400' : 'bg-red-400']" />
          </div>
          <div :class="['text-lg font-semibold', svc.status === 'ok' ? 'text-green-400' : 'text-red-400']">
            {{ svc.status === 'ok' ? '正常運行' : '服務異常' }}
          </div>
          <div
            v-if="svc.latency"
            class="mt-0.5 font-mono text-xs text-gray-500"
          >
            {{ svc.latency }}ms
          </div>
        </div>

        <div class="rounded-xl border border-white/10 bg-gray-900 p-4">
          <div class="mb-2 flex items-center justify-between">
            <span class="text-sm text-gray-300">Crawler</span>
            <span :class="['h-2.5 w-2.5 rounded-full', todaySummary.failed > 0 ? 'bg-yellow-400' : 'bg-green-400']" />
          </div>
          <div :class="['text-lg font-semibold', todaySummary.failed > 0 ? 'text-yellow-400' : 'text-green-400']">
            {{ todaySummary.failed > 0 ? `${todaySummary.failed} 筆失敗` : '全部正常' }}
          </div>
        </div>
      </div>
    </section>

    <!-- 今日爬蟲摘要 -->
    <section>
      <h2 class="mb-3 text-xs font-bold uppercase tracking-wide text-gray-500">
        今日爬蟲摘要
      </h2>
      <div class="grid grid-cols-3 gap-3">
        <div class="rounded-xl border border-white/10 bg-gray-900 p-4 text-center">
          <div class="font-mono text-3xl font-bold text-green-400">
            {{ todaySummary.success }}
          </div>
          <div class="mt-1 text-xs text-gray-500">
            成功執行
          </div>
        </div>
        <div class="rounded-xl border border-white/10 bg-gray-900 p-4 text-center">
          <div :class="['font-mono text-3xl font-bold', todaySummary.failed > 0 ? 'text-red-400' : 'text-gray-500']">
            {{ todaySummary.failed }}
          </div>
          <div class="mt-1 text-xs text-gray-500">
            執行失敗
          </div>
        </div>
        <div class="rounded-xl border border-white/10 bg-gray-900 p-4 text-center">
          <div class="font-mono text-3xl font-bold text-blue-400">
            {{ todaySummary.totalRecords.toLocaleString() }}
          </div>
          <div class="mt-1 text-xs text-gray-500">
            寫入筆數
          </div>
        </div>
      </div>
    </section>

    <!-- 今日執行紀錄 -->
    <section>
      <h2 class="mb-3 text-xs font-bold uppercase tracking-wide text-gray-500">
        今日執行紀錄
      </h2>
      <div
        v-if="isLoading"
        class="text-sm text-gray-500"
      >
        載入中…
      </div>
      <div
        v-else
        class="rounded-xl border border-white/10 bg-gray-900 overflow-hidden"
      >
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-white/10">
              <th class="px-4 py-2.5 text-left text-xs text-gray-500">
                爬蟲
              </th>
              <th class="px-4 py-2.5 text-left text-xs text-gray-500">
                時間
              </th>
              <th class="px-4 py-2.5 text-center text-xs text-gray-500">
                狀態
              </th>
              <th class="px-4 py-2.5 text-right text-xs text-gray-500">
                筆數
              </th>
              <th class="px-4 py-2.5 text-right text-xs text-gray-500">
                耗時
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="log in todayLogs"
              :key="log.id"
              class="border-b border-white/5 hover:bg-white/5"
            >
              <td class="px-4 py-2.5 font-mono text-xs text-gray-300">
                {{ log.crawlerName }}
              </td>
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
              <td
                colspan="5"
                class="py-8 text-center text-sm text-gray-600"
              >
                今日尚無爬蟲執行紀錄
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

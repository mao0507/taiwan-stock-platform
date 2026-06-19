<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  page: number
  totalPages: number
  total?: number
}

const props = defineProps<Props>()
const emit = defineEmits<{ 'page-change': [page: number] }>()

const pages = computed(() => {
  const arr: (number | '...')[] = []
  const { page, totalPages } = props
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1)
  arr.push(1)
  if (page > 3) arr.push('...')
  for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) arr.push(i)
  if (page < totalPages - 2) arr.push('...')
  arr.push(totalPages)
  return arr
})
</script>

<template>
  <div class="flex items-center gap-1">
    <button
      :disabled="page <= 1"
      class="flex h-8 w-8 items-center justify-center rounded-md border border-gray-200 text-sm disabled:opacity-40 hover:bg-gray-50"
      @click="emit('page-change', page - 1)"
    >‹</button>

    <template v-for="p in pages" :key="p">
      <span v-if="p === '...'" class="px-1 text-gray-400">…</span>
      <button
        v-else
        :class="[
          'flex h-8 w-8 items-center justify-center rounded-md text-sm font-medium',
          p === page
            ? 'bg-up text-white'
            : 'border border-gray-200 hover:bg-gray-50 text-gray-700',
        ]"
        @click="emit('page-change', p)"
      >{{ p }}</button>
    </template>

    <button
      :disabled="page >= totalPages"
      class="flex h-8 w-8 items-center justify-center rounded-md border border-gray-200 text-sm disabled:opacity-40 hover:bg-gray-50"
      @click="emit('page-change', page + 1)"
    >›</button>

    <span v-if="total !== undefined" class="ml-2 text-xs text-gray-400">
      共 {{ total }} 筆
    </span>
  </div>
</template>

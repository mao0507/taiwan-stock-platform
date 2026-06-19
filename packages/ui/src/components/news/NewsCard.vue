<script setup lang="ts">
import { computed } from 'vue'
import type { NewsItem } from '@taiwan-stock/types'
import { NEWS_SOURCE_LABEL } from '@taiwan-stock/types'
import MopsAnnouncementTag from './MopsAnnouncementTag.vue'

interface Props {
  news: NewsItem
}

const props = defineProps<Props>()

const relativeTime = computed(() => {
  const diff = Date.now() - new Date(props.news.publishedAt).getTime()
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return '剛剛'
  if (mins < 60) return `${mins} 分鐘前`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} 小時前`
  const days = Math.floor(hours / 24)
  return `${days} 天前`
})

const sourceLabel = computed(() =>
  NEWS_SOURCE_LABEL[props.news.source] ?? props.news.source
)
</script>

<template>
  <a
    :href="news.url"
    target="_blank"
    rel="noopener noreferrer"
    class="block rounded-lg p-3.5 transition-colors hover:bg-gray-50"
  >
    <div class="mb-1.5 flex items-center gap-2">
      <MopsAnnouncementTag :category="news.category" />
      <span class="text-xs text-gray-400">{{ sourceLabel }}</span>
      <span class="ml-auto text-xs text-gray-400">{{ relativeTime }}</span>
    </div>
    <p class="line-clamp-2 text-sm font-medium leading-snug text-gray-800 hover:text-up">
      {{ news.title }}
    </p>
    <p v-if="news.summary" class="mt-1 line-clamp-1 text-xs text-gray-400">
      {{ news.summary }}
    </p>
  </a>
</template>

<script setup lang="ts">
import { ref } from 'vue'

interface Props {
  content: string
  placement?: 'top' | 'bottom' | 'left' | 'right'
}

withDefaults(defineProps<Props>(), { placement: 'top' })
const visible = ref(false)
</script>

<template>
  <div
    class="relative inline-flex"
    @mouseenter="visible = true"
    @mouseleave="visible = false"
  >
    <slot />
    <Transition name="tooltip">
      <div
        v-if="visible"
        :class="[
          'absolute z-50 whitespace-nowrap rounded-md bg-gray-900 px-2.5 py-1.5',
          'text-xs text-white shadow-sm pointer-events-none',
          placement === 'top' && 'bottom-full left-1/2 -translate-x-1/2 mb-1.5',
          placement === 'bottom' && 'top-full left-1/2 -translate-x-1/2 mt-1.5',
          placement === 'left' && 'right-full top-1/2 -translate-y-1/2 mr-1.5',
          placement === 'right' && 'left-full top-1/2 -translate-y-1/2 ml-1.5',
        ]"
      >{{ content }}</div>
    </Transition>
  </div>
</template>

<style scoped>
.tooltip-enter-active, .tooltip-leave-active { transition: opacity 0.15s; }
.tooltip-enter-from, .tooltip-leave-to { opacity: 0; }
</style>

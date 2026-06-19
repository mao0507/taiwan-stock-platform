<script setup lang="ts">
import { cn } from '../../lib/utils'

interface SelectOption {
  label: string
  value: string | number
}

interface Props {
  modelValue?: string | number
  options: SelectOption[]
  placeholder?: string
  label?: string
  error?: string
  disabled?: boolean
  class?: string
}

const props = withDefaults(defineProps<Props>(), { disabled: false })
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
</script>

<template>
  <div class="flex flex-col gap-1">
    <label v-if="label" class="text-sm font-medium text-gray-700">{{ label }}</label>
    <select
      :value="modelValue"
      :disabled="disabled"
      :class="cn(
        'h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm',
        'transition-colors outline-none focus:border-up focus:ring-2 focus:ring-up/20',
        'disabled:cursor-not-allowed disabled:bg-gray-50',
        props.class,
      )"
      @change="emit('update:modelValue', ($event.target as HTMLSelectElement).value)"
    >
      <option v-if="placeholder" value="" disabled selected>{{ placeholder }}</option>
      <option
        v-for="opt in options"
        :key="opt.value"
        :value="opt.value"
      >
        {{ opt.label }}
      </option>
    </select>
    <p v-if="error" class="text-xs text-red-500">{{ error }}</p>
  </div>
</template>

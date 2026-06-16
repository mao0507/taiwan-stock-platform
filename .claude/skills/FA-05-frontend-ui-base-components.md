---
name: FA-05-frontend-ui-base-components
description: 建立前端共用 UI 元件庫基礎，整合 shadcn-vue + Tailwind CSS，建立 AppButton、AppInput、AppSelect、AppModal、AppPagination、AppTooltip 基礎元件。需在 FA-01 完成後執行，與 FA-02/FA-03 可並行。
---

# FA-05｜shadcn-ui 整合 + 基礎元件

## 角色
前端工程師 A — 基礎架構

## 輸入
- FA-01 完成（Monorepo 骨架、tailwind-config）

## 輸出
- `packages/ui` 完整設定（shadcn-vue + Tailwind）
- 6 個基礎 UI 元件（AppButton、AppInput、AppSelect、AppModal、AppPagination、AppTooltip）

---

## 目錄結構

```
packages/ui/
├── package.json
├── tsconfig.json
├── components.json       # shadcn-vue 設定
├── tailwind.config.ts
└── src/
    ├── index.ts
    ├── components/
    │   ├── base/
    │   │   ├── AppButton.vue
    │   │   ├── AppInput.vue
    │   │   ├── AppSelect.vue
    │   │   ├── AppModal.vue
    │   │   ├── AppPagination.vue
    │   │   └── AppTooltip.vue
    │   └── shadcn/       # shadcn 原始元件（自動生成）
    └── lib/
        └── utils.ts      # cn() 工具函式
```

---

## 執行步驟

### Step 1｜package.json + tsconfig.json

```json
// packages/ui/package.json
{
  "name": "@taiwan-stock/ui",
  "version": "0.0.0",
  "private": true,
  "exports": {
    ".": "./src/index.ts"
  },
  "scripts": {
    "type-check": "tsc --noEmit"
  },
  "dependencies": {
    "class-variance-authority": "^0.7.0",
    "clsx": "^2.1.0",
    "lucide-vue-next": "^0.378.0",
    "radix-vue": "^1.9.0",
    "tailwind-merge": "^2.3.0",
    "vue": "^3.4.0"
  },
  "devDependencies": {
    "@taiwan-stock/tailwind-config": "workspace:*",
    "@taiwan-stock/tsconfig": "workspace:*",
    "tailwindcss": "^3.4.0",
    "typescript": "^5.4.0"
  }
}
```

```json
// packages/ui/tsconfig.json
{
  "extends": "@taiwan-stock/tsconfig/vue",
  "include": ["src/**/*"],
  "exclude": ["node_modules"]
}
```

---

### Step 2｜tailwind.config.ts（繼承共用設定）

```typescript
// packages/ui/tailwind.config.ts
import baseConfig from '@taiwan-stock/tailwind-config'
import type { Config } from 'tailwindcss'

export default {
  ...baseConfig,
  content: ['./src/**/*.{vue,ts}'],
} satisfies Config
```

---

### Step 3｜lib/utils.ts（cn 工具函式）

```typescript
// packages/ui/src/lib/utils.ts
import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * 合併 Tailwind class，自動處理衝突
 * 用法：cn('px-4 py-2', isLarge && 'px-8', className)
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
```

---

### Step 4｜AppButton.vue

```vue
<!-- packages/ui/src/components/base/AppButton.vue -->
<script setup lang="ts">
import { computed } from 'vue'
import { cn } from '../../lib/utils'

interface Props {
  variant?: 'default' | 'outline' | 'ghost' | 'destructive' | 'link'
  size?: 'sm' | 'md' | 'lg' | 'icon'
  loading?: boolean
  disabled?: boolean
  type?: 'button' | 'submit' | 'reset'
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'default',
  size: 'md',
  loading: false,
  disabled: false,
  type: 'button',
})

const emit = defineEmits<{ click: [e: MouseEvent] }>()

const isDisabled = computed(() => props.disabled || props.loading)

const classes = computed(() =>
  cn(
    // 基礎樣式
    'inline-flex items-center justify-center gap-2 rounded-lg font-medium',
    'transition-all duration-150 cursor-pointer select-none',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
    'disabled:pointer-events-none disabled:opacity-50',
    // Variant
    {
      default: 'bg-up text-white hover:bg-up/90 focus-visible:ring-up',
      outline: 'border border-gray-200 bg-white hover:bg-gray-50 text-gray-900',
      ghost: 'hover:bg-gray-100 text-gray-700',
      destructive: 'bg-red-500 text-white hover:bg-red-600',
      link: 'text-up underline-offset-4 hover:underline p-0 h-auto',
    }[props.variant],
    // Size
    props.variant !== 'link' && {
      sm: 'h-8 px-3 text-xs',
      md: 'h-10 px-4 text-sm',
      lg: 'h-11 px-6 text-base',
      icon: 'h-10 w-10 p-0',
    }[props.size],
    props.class,
  ),
)
</script>

<template>
  <button
    :type="type"
    :disabled="isDisabled"
    :class="classes"
    @click="emit('click', $event)"
  >
    <!-- Loading spinner -->
    <svg
      v-if="loading"
      class="h-4 w-4 animate-spin"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
      <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
    <slot />
  </button>
</template>
```

---

### Step 5｜AppInput.vue

```vue
<!-- packages/ui/src/components/base/AppInput.vue -->
<script setup lang="ts">
import { computed, useId } from 'vue'
import { cn } from '../../lib/utils'

interface Props {
  modelValue?: string | number
  label?: string
  placeholder?: string
  error?: string
  disabled?: boolean
  type?: string
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  type: 'text',
  disabled: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  blur: [e: FocusEvent]
}>()

const id = useId()

const inputClass = computed(() =>
  cn(
    'w-full h-10 rounded-lg border px-3 text-sm text-gray-900',
    'bg-white placeholder:text-gray-400',
    'transition-colors duration-150 outline-none',
    'focus:border-up focus:ring-2 focus:ring-up/20',
    'disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-400',
    props.error ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-gray-200',
    props.class,
  ),
)
</script>

<template>
  <div class="flex flex-col gap-1">
    <label v-if="label" :for="id" class="text-sm font-medium text-gray-700">
      {{ label }}
    </label>
    <input
      :id="id"
      :type="type"
      :value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :class="inputClass"
      @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
      @blur="emit('blur', $event)"
    >
    <p v-if="error" class="text-xs text-red-500">{{ error }}</p>
  </div>
</template>
```

---

### Step 6｜AppSelect.vue

```vue
<!-- packages/ui/src/components/base/AppSelect.vue -->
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
```

---

### Step 7｜AppModal.vue

```vue
<!-- packages/ui/src/components/base/AppModal.vue -->
<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'

interface Props {
  open: boolean
  title?: string
  size?: 'sm' | 'md' | 'lg'
}

const props = withDefaults(defineProps<Props>(), { size: 'md' })
const emit = defineEmits<{ close: [] }>()

const sizeClass = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close')
}

onMounted(() => document.addEventListener('keydown', onKeydown))
onUnmounted(() => document.removeEventListener('keydown', onKeydown))
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div
        v-if="open"
        class="fixed inset-0 z-50 flex items-center justify-center p-4"
        @click.self="emit('close')"
      >
        <!-- Backdrop -->
        <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" />

        <!-- Modal box -->
        <div
          :class="['relative w-full rounded-xl bg-white shadow-xl', sizeClass[size]]"
          role="dialog"
          aria-modal="true"
        >
          <!-- Header -->
          <div v-if="title || $slots.header" class="flex items-center justify-between border-b border-gray-100 px-6 py-4">
            <slot name="header">
              <h3 class="text-base font-semibold text-gray-900">{{ title }}</h3>
            </slot>
            <button
              class="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
              @click="emit('close')"
            >
              <svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <!-- Body -->
          <div class="px-6 py-4">
            <slot />
          </div>

          <!-- Footer -->
          <div v-if="$slots.footer" class="border-t border-gray-100 px-6 py-4">
            <slot name="footer" />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-enter-active, .modal-leave-active { transition: opacity 0.2s ease; }
.modal-enter-from, .modal-leave-to { opacity: 0; }
</style>
```

---

### Step 8｜AppPagination.vue

```vue
<!-- packages/ui/src/components/base/AppPagination.vue -->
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
```

---

### Step 9｜AppTooltip.vue

```vue
<!-- packages/ui/src/components/base/AppTooltip.vue -->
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
```

---

### Step 10｜index.ts

```typescript
// packages/ui/src/index.ts
export { default as AppButton } from './components/base/AppButton.vue'
export { default as AppInput } from './components/base/AppInput.vue'
export { default as AppSelect } from './components/base/AppSelect.vue'
export { default as AppModal } from './components/base/AppModal.vue'
export { default as AppPagination } from './components/base/AppPagination.vue'
export { default as AppTooltip } from './components/base/AppTooltip.vue'
export { cn } from './lib/utils'
```

---

## 驗收檢查

| 元件 | 測試方式 | 預期結果 |
|------|---------|---------|
| AppButton | loading=true | 顯示 spinner，disabled |
| AppButton | variant='outline' | 白底邊框樣式 |
| AppInput | 輸入時 v-model 更新 | 父元件接收到值 |
| AppInput | error='錯誤訊息' | 紅色邊框 + 錯誤文字 |
| AppModal | open=true | 顯示 modal + backdrop |
| AppModal | 按 ESC | emit close |
| AppPagination | totalPages=10, page=5 | 省略號正確顯示 |
| AppTooltip | hover | 顯示 tooltip 文字 |

---

## 注意事項
- `AppModal` 使用 `<Teleport to="body">` 確保 z-index 不受父元素 overflow 影響
- `cn()` 使用 `tailwind-merge` 解決 class 衝突（如 `px-4 px-8` → 只保留 `px-8`）
- `AppButton` 的 variant='link' 不套用 size class（因為 link 樣式無需高度）
- `AppPagination` 的省略號邏輯：左右各最多顯示 3 個相鄰頁碼


---
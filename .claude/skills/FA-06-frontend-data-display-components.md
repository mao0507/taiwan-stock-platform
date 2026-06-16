---
name: FA-06-frontend-data-display-components
description: 建立台股專用資料展示元件，包含 StockPriceTag（漲跌顏色）、ChangePercent（漲跌幅格式化）、DataTable（排序/分頁/skeleton）、TrendBadge（連買連賣）、InstitutionalFlow（三大法人）、VolumeBar（成交量）。需在 FA-05 完成後執行。
---

# FA-06｜資料展示元件

## 角色
前端工程師 A — 基礎架構

## 輸入
- FA-05 完成（AppButton、cn 工具函式）
- FA-02 完成（共用型別）

## 輸出
- 6 個台股專用資料展示元件

---

## 執行步驟

### Step 1｜StockPriceTag.vue

```vue
<!-- packages/ui/src/components/data/StockPriceTag.vue -->
<script setup lang="ts">
import { computed } from 'vue'
import { cn } from '../../lib/utils'

interface Props {
  price: number
  change?: number
  changePct?: number | null
  size?: 'sm' | 'md' | 'lg'
  showArrow?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  size: 'md',
  showArrow: true,
})

const direction = computed(() => {
  if (!props.changePct && props.changePct !== 0) return 'flat'
  if (props.changePct > 0) return 'up'
  if (props.changePct < 0) return 'down'
  return 'flat'
})

const colorClass = computed(() => ({
  up: 'text-up',
  down: 'text-down',
  flat: 'text-gray-500',
}[direction.value]))

const badgeClass = computed(() => ({
  up: 'bg-up-soft text-up',
  down: 'bg-down-soft text-down',
  flat: 'bg-gray-100 text-gray-500',
}[direction.value]))

const arrow = computed(() => ({
  up: '▲',
  down: '▼',
  flat: '—',
}[direction.value]))

const priceSize = computed(() => ({
  sm: 'text-base font-medium',
  md: 'text-xl font-semibold',
  lg: 'text-3xl font-bold',
}[props.size]))

const formattedPct = computed(() => {
  if (props.changePct == null) return null
  const sign = props.changePct >= 0 ? '+' : ''
  return `${sign}${props.changePct.toFixed(2)}%`
})
</script>

<template>
  <div class="inline-flex items-baseline gap-2">
    <!-- 收盤價 -->
    <span :class="[priceSize, 'font-mono tabular-nums', colorClass]">
      {{ price.toFixed(2) }}
    </span>

    <!-- 漲跌幅 badge -->
    <span
      v-if="formattedPct"
      :class="['inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-xs font-semibold', badgeClass]"
    >
      <span v-if="showArrow">{{ arrow }}</span>
      {{ formattedPct }}
    </span>
  </div>
</template>
```

---

### Step 2｜ChangePercent.vue

```vue
<!-- packages/ui/src/components/data/ChangePercent.vue -->
<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  value: number | null
  showSign?: boolean
  decimals?: number
}

const props = withDefaults(defineProps<Props>(), {
  showSign: true,
  decimals: 2,
})

const formatted = computed(() => {
  if (props.value == null) return '—'
  const sign = props.showSign && props.value > 0 ? '+' : ''
  return `${sign}${props.value.toFixed(props.decimals)}%`
})

const colorClass = computed(() => {
  if (props.value == null) return 'text-gray-400'
  if (props.value > 0) return 'text-up'
  if (props.value < 0) return 'text-down'
  return 'text-gray-500'
})
</script>

<template>
  <span :class="['font-mono tabular-nums text-sm font-medium', colorClass]">
    {{ formatted }}
  </span>
</template>
```

---

### Step 3｜DataTable.vue

```vue
<!-- packages/ui/src/components/data/DataTable.vue -->
<script setup lang="ts" generic="T extends Record<string, unknown>">
import { ref, computed } from 'vue'

interface Column<Row> {
  key: keyof Row | string
  label: string
  sortable?: boolean
  align?: 'left' | 'center' | 'right'
  width?: string
}

interface Props {
  columns: Column<T>[]
  data: T[]
  loading?: boolean
  skeletonRows?: number
  rowKey?: keyof T
  stickyHeader?: boolean
  emptyText?: string
  onRowClick?: (row: T) => void
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  skeletonRows: 10,
  emptyText: '目前沒有資料',
  stickyHeader: true,
})

const sortKey = ref<string | null>(null)
const sortOrder = ref<'asc' | 'desc'>('asc')

function handleSort(key: string, sortable?: boolean) {
  if (!sortable) return
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortKey.value = key
    sortOrder.value = 'asc'
  }
}

const alignClass = (align?: string) => ({
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
}[align ?? 'left'])
</script>

<template>
  <div class="w-full overflow-x-auto rounded-xl border border-gray-100">
    <table class="w-full text-sm">
      <!-- Header -->
      <thead>
        <tr class="border-b border-gray-100 bg-gray-50">
          <th
            v-for="col in columns"
            :key="String(col.key)"
            :class="[
              'px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-gray-400',
              alignClass(col.align),
              col.sortable && 'cursor-pointer select-none hover:text-gray-600',
              stickyHeader && 'sticky top-0 bg-gray-50',
              col.width ?? '',
            ]"
            @click="handleSort(String(col.key), col.sortable)"
          >
            <span class="inline-flex items-center gap-1">
              {{ col.label }}
              <span v-if="col.sortable" class="text-gray-300">
                {{ sortKey === String(col.key) ? (sortOrder === 'asc' ? '↑' : '↓') : '↕' }}
              </span>
            </span>
          </th>
        </tr>
      </thead>

      <!-- Skeleton loading -->
      <tbody v-if="loading">
        <tr v-for="i in skeletonRows" :key="i" class="border-b border-gray-50">
          <td v-for="col in columns" :key="String(col.key)" class="px-3 py-3">
            <div class="h-4 animate-pulse rounded bg-gray-100" />
          </td>
        </tr>
      </tbody>

      <!-- Empty state -->
      <tbody v-else-if="data.length === 0">
        <tr>
          <td :colspan="columns.length" class="py-12 text-center text-sm text-gray-400">
            {{ emptyText }}
          </td>
        </tr>
      </tbody>

      <!-- Data rows -->
      <tbody v-else>
        <tr
          v-for="(row, i) in data"
          :key="rowKey ? String(row[rowKey]) : i"
          :class="[
            'border-b border-gray-50 transition-colors',
            onRowClick && 'cursor-pointer hover:bg-gray-50',
          ]"
          @click="onRowClick?.(row)"
        >
          <td
            v-for="col in columns"
            :key="String(col.key)"
            :class="['px-3 py-3 text-gray-800', alignClass(col.align)]"
          >
            <!-- 允許父元件 slot 自訂渲染 -->
            <slot :name="`cell-${String(col.key)}`" :row="row" :value="row[col.key as keyof T]">
              {{ row[col.key as keyof T] }}
            </slot>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
```

---

### Step 4｜TrendBadge.vue

```vue
<!-- packages/ui/src/components/data/TrendBadge.vue -->
<script setup lang="ts">
interface Props {
  days: number
  direction: 'buy' | 'sell'
  size?: 'sm' | 'md'
}

withDefaults(defineProps<Props>(), { size: 'md' })
</script>

<template>
  <span
    :class="[
      'inline-flex items-center gap-1 rounded-full font-semibold',
      size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-xs',
      direction === 'buy'
        ? 'bg-up-soft text-up'
        : 'bg-down-soft text-down',
    ]"
  >
    <span>{{ direction === 'buy' ? '▲' : '▼' }}</span>
    <span>連{{ direction === 'buy' ? '買' : '賣' }} {{ days }} 日</span>
  </span>
</template>
```

---

### Step 5｜InstitutionalFlow.vue

```vue
<!-- packages/ui/src/components/data/InstitutionalFlow.vue -->
<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  foreignNet: number
  trustNet: number
  dealerNet: number
  showBars?: boolean
}

const props = withDefaults(defineProps<Props>(), { showBars: true })

const items = computed(() => [
  { label: '外資', value: props.foreignNet },
  { label: '投信', value: props.trustNet },
  { label: '自營', value: props.dealerNet },
])

const maxAbs = computed(() =>
  Math.max(...items.value.map(i => Math.abs(i.value)), 1)
)

function fmt(v: number): string {
  const abs = Math.abs(v)
  const sign = v >= 0 ? '+' : '-'
  if (abs >= 1e8) return `${sign}${(abs / 1e8).toFixed(1)}億`
  if (abs >= 1e4) return `${sign}${(abs / 1e4).toFixed(0)}萬`
  return `${sign}${abs.toLocaleString()}`
}
</script>

<template>
  <div class="space-y-2">
    <div v-for="item in items" :key="item.label" class="flex items-center gap-2">
      <span class="w-8 text-right text-xs text-gray-500">{{ item.label }}</span>

      <!-- 進度條 -->
      <div v-if="showBars" class="flex h-2.5 flex-1 overflow-hidden rounded-full bg-gray-100">
        <div
          :class="['h-full rounded-full transition-all', item.value >= 0 ? 'bg-up ml-auto' : 'bg-down']"
          :style="{ width: `${(Math.abs(item.value) / maxAbs) * 100}%` }"
        />
      </div>

      <!-- 數值 -->
      <span
        :class="['w-20 text-right font-mono text-xs font-semibold tabular-nums', item.value >= 0 ? 'text-up' : 'text-down']"
      >
        {{ fmt(item.value) }}
      </span>
    </div>
  </div>
</template>
```

---

### Step 6｜VolumeBar.vue

```vue
<!-- packages/ui/src/components/data/VolumeBar.vue -->
<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  volume: number
  maxVolume: number
  isUp?: boolean        // 當日漲跌（決定顏色）
  showLabel?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  isUp: true,
  showLabel: false,
})

const pct = computed(() =>
  props.maxVolume > 0
    ? Math.min((props.volume / props.maxVolume) * 100, 100)
    : 0
)

function fmt(v: number): string {
  if (v >= 1e4) return `${(v / 1e4).toFixed(1)}萬`
  return v.toLocaleString()
}
</script>

<template>
  <div class="flex items-center gap-1.5">
    <div class="h-2.5 flex-1 overflow-hidden rounded-full bg-gray-100">
      <div
        :class="['h-full rounded-full transition-all', isUp ? 'bg-up/60' : 'bg-down/60']"
        :style="{ width: `${pct}%` }"
      />
    </div>
    <span v-if="showLabel" class="w-14 text-right font-mono text-xs text-gray-400">
      {{ fmt(volume) }}
    </span>
  </div>
</template>
```

---

### Step 7｜更新 packages/ui/src/index.ts

```typescript
// packages/ui/src/index.ts（新增資料展示元件）

// 基礎元件（FA-05）
export { default as AppButton } from './components/base/AppButton.vue'
export { default as AppInput } from './components/base/AppInput.vue'
export { default as AppSelect } from './components/base/AppSelect.vue'
export { default as AppModal } from './components/base/AppModal.vue'
export { default as AppPagination } from './components/base/AppPagination.vue'
export { default as AppTooltip } from './components/base/AppTooltip.vue'

// 資料展示元件（FA-06）
export { default as StockPriceTag } from './components/data/StockPriceTag.vue'
export { default as ChangePercent } from './components/data/ChangePercent.vue'
export { default as DataTable } from './components/data/DataTable.vue'
export { default as TrendBadge } from './components/data/TrendBadge.vue'
export { default as InstitutionalFlow } from './components/data/InstitutionalFlow.vue'
export { default as VolumeBar } from './components/data/VolumeBar.vue'

// 工具
export { cn } from './lib/utils'
```

---

## 驗收檢查

| 元件 | 測試案例 | 預期結果 |
|------|---------|---------|
| StockPriceTag | changePct=2.35 | 紅色 +2.35% badge |
| StockPriceTag | changePct=-1.20 | 綠色 -1.20% badge |
| StockPriceTag | changePct=0 | 灰色 0.00% badge |
| ChangePercent | value=null | 顯示「—」|
| DataTable | loading=true | skeleton 骨架屏 |
| DataTable | data=[] | 顯示空狀態文字 |
| DataTable | 點擊可排序欄位 | 排序圖示切換 |
| TrendBadge | direction='buy', days=5 | 「▲ 連買 5 日」紅色 badge |
| InstitutionalFlow | foreignNet=-1e8 | 紅色進度條靠右（賣超）|
| VolumeBar | volume=5000, max=10000 | 50% 寬度 |

---

## 注意事項
- `DataTable` 使用 TypeScript 泛型（`generic="T"`），確保型別安全
- `DataTable` 的 slot 名稱格式為 `cell-{key}`，父元件可覆寫特定欄位的渲染
- `InstitutionalFlow` 的 `fmt()` 自動選擇億/萬/元格式，處理台股大數值
- `StockPriceTag` 的 `showArrow=false` 可只顯示顏色不顯示箭頭（用於精簡版）


---
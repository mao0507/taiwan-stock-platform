---
name: FC-06-auth-pages
description: 建立登入（Login.vue）、註冊（Register.vue）、Google OAuth Callback（Callback.vue）三個認證頁面。包含 Zod 表單驗證、GoogleLoginButton、錯誤訊息顯示、callback token 解析存入 store。需在 FC-01、FC-02、FA-03、FA-07 完成後執行。
---

# FC-06｜登入 / 註冊 / Callback 頁

## 角色
前端工程師 C — 功能頁面 + Admin

## 輸入
- FC-01 完成（useAuthStore）
- FC-02 完成（Vue Router，含 guestOnly guard）
- FA-03 完成（loginSchema、registerSchema）
- FA-07 完成（GoogleLoginButton）

## 輸出
- `views/Auth/Login.vue`
- `views/Auth/Register.vue`
- `views/Auth/Callback.vue`

---

## 執行步驟

### Step 1｜views/Auth/Login.vue

```vue
<!-- apps/web/src/views/Auth/Login.vue -->
<script setup lang="ts">
import { ref, reactive } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth.store'
import { loginSchema } from '@taiwan-stock/zod-schemas'
import { authApi } from '@taiwan-stock/api-client'
import { AppInput, AppButton, GoogleLoginButton } from '@taiwan-stock/ui'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()

const form = reactive({ email: '', password: '' })
const errors = ref<Record<string, string>>({})
const serverError = ref('')
const isLoading = ref(false)
const googleLoading = ref(false)

async function onSubmit(): Promise<void> {
  errors.value = {}
  serverError.value = ''

  // Zod 驗證
  const result = loginSchema.safeParse(form)
  if (!result.success) {
    for (const issue of result.error.issues) {
      const field = issue.path[0]?.toString() ?? ''
      errors.value[field] = issue.message
    }
    return
  }

  isLoading.value = true
  try {
    await authStore.login({ email: form.email, password: form.password })
    // 登入成功：導向 redirect 或首頁
    const redirect = route.query['redirect'] as string | undefined
    await router.push(redirect ?? '/')
  } catch (e: unknown) {
    const msg = (e as { response?: { data?: { error?: { message?: string } } } })
      ?.response?.data?.error?.message
    serverError.value = msg ?? '登入失敗，請確認帳號與密碼'
  } finally {
    isLoading.value = false
  }
}

function onGoogleLogin(): void {
  googleLoading.value = true
  window.location.href = authApi.getGoogleAuthUrl()
}
</script>

<template>
  <div class="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
    <h2 class="mb-1 text-lg font-bold text-gray-900">歡迎回來</h2>
    <p class="mb-5 text-sm text-gray-400">登入以使用自選股與個人化功能</p>

    <!-- Tab 切換（登入/註冊）-->
    <div class="mb-5 flex overflow-hidden rounded-lg border border-gray-200">
      <span class="flex-1 bg-up py-2 text-center text-sm font-semibold text-white">登入</span>
      <router-link
        to="/register"
        class="flex-1 py-2 text-center text-sm font-medium text-gray-500 hover:bg-gray-50"
      >註冊</router-link>
    </div>

    <!-- 錯誤訊息 -->
    <div v-if="serverError" class="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">
      {{ serverError }}
    </div>

    <!-- 表單 -->
    <form class="space-y-4" @submit.prevent="onSubmit">
      <AppInput
        v-model="form.email"
        label="電子郵件"
        type="email"
        placeholder="your@email.com"
        :error="errors['email']"
      />
      <AppInput
        v-model="form.password"
        label="密碼"
        type="password"
        placeholder="請輸入密碼"
        :error="errors['password']"
      />
      <AppButton
        type="submit"
        :loading="isLoading"
        class="w-full"
      >
        登入
      </AppButton>
    </form>

    <!-- 分隔線 -->
    <div class="relative my-5">
      <div class="absolute inset-0 flex items-center">
        <span class="w-full border-t border-gray-100" />
      </div>
      <div class="relative flex justify-center">
        <span class="bg-white px-3 text-xs text-gray-400">或</span>
      </div>
    </div>

    <!-- Google 登入 -->
    <GoogleLoginButton
      :loading="googleLoading"
      :full-width="true"
      @click="onGoogleLogin"
    />
  </div>
</template>
```

---

### Step 2｜views/Auth/Register.vue

```vue
<!-- apps/web/src/views/Auth/Register.vue -->
<script setup lang="ts">
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth.store'
import { registerSchema } from '@taiwan-stock/zod-schemas'
import { authApi } from '@taiwan-stock/api-client'
import { AppInput, AppButton, GoogleLoginButton } from '@taiwan-stock/ui'

const router = useRouter()
const authStore = useAuthStore()

const form = reactive({ email: '', password: '', confirmPassword: '', nickname: '' })
const errors = ref<Record<string, string>>({})
const serverError = ref('')
const isLoading = ref(false)
const googleLoading = ref(false)

async function onSubmit(): Promise<void> {
  errors.value = {}
  serverError.value = ''

  const result = registerSchema.safeParse(form)
  if (!result.success) {
    for (const issue of result.error.issues) {
      const field = issue.path[0]?.toString() ?? ''
      errors.value[field] = issue.message
    }
    return
  }

  isLoading.value = true
  try {
    await authStore.register({
      email: form.email,
      password: form.password,
      nickname: form.nickname,
    })
    await router.push('/')
  } catch (e: unknown) {
    const status = (e as { response?: { status?: number } })?.response?.status
    const msg = (e as { response?: { data?: { error?: { message?: string } } } })
      ?.response?.data?.error?.message
    if (status === 409) {
      serverError.value = '此 Email 已被註冊，請直接登入'
    } else {
      serverError.value = msg ?? '註冊失敗，請稍後再試'
    }
  } finally {
    isLoading.value = false
  }
}

function onGoogleLogin(): void {
  googleLoading.value = true
  window.location.href = authApi.getGoogleAuthUrl()
}
</script>

<template>
  <div class="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
    <h2 class="mb-1 text-lg font-bold text-gray-900">建立帳號</h2>
    <p class="mb-5 text-sm text-gray-400">免費使用自選股與個人化功能</p>

    <!-- Tab 切換 -->
    <div class="mb-5 flex overflow-hidden rounded-lg border border-gray-200">
      <router-link
        to="/login"
        class="flex-1 py-2 text-center text-sm font-medium text-gray-500 hover:bg-gray-50"
      >登入</router-link>
      <span class="flex-1 bg-up py-2 text-center text-sm font-semibold text-white">註冊</span>
    </div>

    <div v-if="serverError" class="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">
      {{ serverError }}
    </div>

    <form class="space-y-4" @submit.prevent="onSubmit">
      <AppInput
        v-model="form.nickname"
        label="暱稱"
        placeholder="請輸入您的暱稱"
        :error="errors['nickname']"
      />
      <AppInput
        v-model="form.email"
        label="電子郵件"
        type="email"
        placeholder="your@email.com"
        :error="errors['email']"
      />
      <AppInput
        v-model="form.password"
        label="密碼"
        type="password"
        placeholder="至少 8 字元，含大小寫與數字"
        :error="errors['password']"
      />
      <AppInput
        v-model="form.confirmPassword"
        label="確認密碼"
        type="password"
        placeholder="再次輸入密碼"
        :error="errors['confirmPassword']"
      />
      <AppButton type="submit" :loading="isLoading" class="w-full">
        建立帳號
      </AppButton>
    </form>

    <div class="relative my-5">
      <div class="absolute inset-0 flex items-center">
        <span class="w-full border-t border-gray-100" />
      </div>
      <div class="relative flex justify-center">
        <span class="bg-white px-3 text-xs text-gray-400">或</span>
      </div>
    </div>

    <GoogleLoginButton :loading="googleLoading" :full-width="true" @click="onGoogleLogin" />
  </div>
</template>
```

---

### Step 3｜views/Auth/Callback.vue（Google OAuth 回調）

```vue
<!-- apps/web/src/views/Auth/Callback.vue -->
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth.store'
import { authApi } from '@taiwan-stock/api-client'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()

const error = ref('')

onMounted(async () => {
  const accessToken = route.query['access_token'] as string | undefined
  const refreshToken = route.query['refresh_token'] as string | undefined
  const errorParam = route.query['error'] as string | undefined

  // 後端傳回錯誤
  if (errorParam) {
    error.value = 'Google 登入失敗，請重試'
    setTimeout(() => router.push('/login'), 3000)
    return
  }

  // 缺少 token
  if (!accessToken || !refreshToken) {
    error.value = '登入資訊不完整，請重試'
    setTimeout(() => router.push('/login'), 3000)
    return
  }

  try {
    // 存入 store
    authStore.setTokens(accessToken, refreshToken)
    // 取得使用者資料
    await authStore.fetchMe()
    // 導向原本要訪問的頁面或首頁
    const redirect = route.query['redirect'] as string | undefined
    await router.replace(redirect ?? '/')
  } catch {
    error.value = '登入處理失敗，請重試'
    authStore.clearTokens()
    setTimeout(() => router.push('/login'), 3000)
  }
})
</script>

<template>
  <div class="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center">
    <!-- 錯誤狀態 -->
    <template v-if="error">
      <div class="text-4xl">❌</div>
      <p class="text-sm font-medium text-red-600">{{ error }}</p>
      <p class="text-xs text-gray-400">3 秒後自動導向登入頁…</p>
    </template>

    <!-- 載入中 -->
    <template v-else>
      <div class="h-8 w-8 animate-spin rounded-full border-4 border-up/20 border-t-up" />
      <p class="text-sm text-gray-500">登入中，請稍候…</p>
    </template>
  </div>
</template>
```

---

## 驗收檢查

| 頁面 | 測試案例 | 預期結果 |
|------|---------|---------|
| Login | 正確帳密 | 登入成功，導向首頁或 redirect |
| Login | 錯誤密碼 | 顯示「帳號或密碼不正確」|
| Login | email 格式錯誤 | 顯示 Zod 驗證錯誤（欄位下方）|
| Register | 正確資料 | 註冊成功，自動登入導向首頁 |
| Register | 已存在 Email | 409 → 顯示「此 Email 已被註冊」|
| Register | 密碼不一致 | 顯示「兩次輸入的密碼不一致」|
| Register | 弱密碼 | 顯示強度規則錯誤訊息 |
| Google 登入 | 點擊按鈕 | 導向 Google 授權頁 |
| Callback | 帶正確 token | 存入 store，導向首頁 |
| Callback | 帶 error param | 顯示錯誤，3 秒後導向登入頁 |
| Callback | 缺少 token | 顯示錯誤，3 秒後導向登入頁 |

---

## 注意事項
- Zod 驗證錯誤顯示在對應欄位下方，伺服器錯誤顯示在表單頂部
- `serverError` 使用 HTTP status code 做差異化處理（409 顯示特定訊息）
- Callback 頁面使用 `router.replace()` 而非 `push()`，避免使用者按返回鍵回到 callback 頁
- Google login 使用 `window.location.href` 直接導向，而非 `router.push()`（需要瀏覽器導向）


---
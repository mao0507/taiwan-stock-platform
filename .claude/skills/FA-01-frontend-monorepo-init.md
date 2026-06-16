---
name: FA-01-frontend-monorepo-init
description: 初始化前端 Monorepo 基礎建設，包含 pnpm workspace、Turborepo、共用 tsconfig/eslint/tailwind 設定、apps/ 與 packages/ 目錄結構。當需要建立前端 Monorepo 骨架時使用此 skill。此為所有前端 Agent 的前置條件。
---

# FA-01｜Frontend Monorepo 初始化

## 角色
前端工程師 A — 基礎架構

## 輸入
- 無（獨立建立）

## 輸出
- pnpm workspace + Turborepo 完整骨架
- 共用 tsconfig、eslint、tailwind 設定套件
- `pnpm dev` 從根目錄可啟動所有服務

---

## 目錄結構

```
frontend-monorepo/
├── apps/
│   ├── web/                    # 主站（Vue3）
│   └── admin/                  # 後台管理（Vue3）
├── packages/
│   ├── types/                  # 共用 TypeScript 型別
│   ├── zod-schemas/            # Zod 驗證 Schema
│   ├── api-client/             # API 請求封裝
│   ├── ui/                     # 共用 UI 元件
│   └── charts/                 # 圖表元件
├── configs/
│   ├── tsconfig/               # 共用 tsconfig
│   ├── eslint-config/          # 共用 ESLint
│   └── tailwind-config/        # 共用 Tailwind
├── package.json
├── pnpm-workspace.yaml
└── turbo.json
```

---

## 執行步驟

### Step 1｜初始化根目錄

```bash
mkdir frontend-monorepo && cd frontend-monorepo
pnpm init
```

根目錄 `package.json`：
```json
{
  "name": "taiwan-stock-frontend",
  "private": true,
  "scripts": {
    "dev": "turbo dev",
    "build": "turbo build",
    "lint": "turbo lint",
    "type-check": "turbo type-check",
    "clean": "turbo clean && rm -rf node_modules"
  },
  "devDependencies": {
    "turbo": "^2.0.0",
    "typescript": "^5.4.0"
  },
  "engines": {
    "node": ">=20.0.0",
    "pnpm": ">=9.0.0"
  }
}
```

---

### Step 2｜pnpm-workspace.yaml

```yaml
packages:
  - "apps/*"
  - "packages/*"
  - "configs/*"
```

---

### Step 3｜turbo.json

```json
{
  "$schema": "https://turbo.build/schema.json",
  "ui": "tui",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "inputs": ["src/**", "*.ts", "*.json", "!node_modules/**"],
      "outputs": ["dist/**", ".nuxt/**"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    },
    "lint": {
      "outputs": []
    },
    "type-check": {
      "dependsOn": ["^build"],
      "outputs": []
    },
    "clean": {
      "cache": false
    }
  }
}
```

---

### Step 4｜configs/tsconfig/

```bash
mkdir -p configs/tsconfig
```

`configs/tsconfig/package.json`：
```json
{
  "name": "@taiwan-stock/tsconfig",
  "version": "0.0.0",
  "private": true,
  "exports": {
    "./base": "./base.json",
    "./vue": "./vue.json"
  }
}
```

`configs/tsconfig/base.json`：
```json
{
  "$schema": "https://json.schemastore.org/tsconfig",
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "allowImportingTsExtensions": true,
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true
  }
}
```

`configs/tsconfig/vue.json`：
```json
{
  "$schema": "https://json.schemastore.org/tsconfig",
  "extends": "./base.json",
  "compilerOptions": {
    "jsx": "preserve",
    "jsxImportSource": "vue",
    "verbatimModuleSyntax": true
  }
}
```

---

### Step 5｜configs/eslint-config/

```bash
mkdir -p configs/eslint-config
```

`configs/eslint-config/package.json`：
```json
{
  "name": "@taiwan-stock/eslint-config",
  "version": "0.0.0",
  "private": true,
  "main": "./vue.js",
  "exports": {
    "./vue": "./vue.js",
    "./base": "./base.js"
  },
  "dependencies": {
    "@typescript-eslint/eslint-plugin": "^7.0.0",
    "@typescript-eslint/parser": "^7.0.0",
    "eslint-plugin-vue": "^9.0.0",
    "vue-eslint-parser": "^9.0.0"
  }
}
```

`configs/eslint-config/base.js`：
```js
/** @type {import('eslint').Linter.Config} */
module.exports = {
  parser: '@typescript-eslint/parser',
  plugins: ['@typescript-eslint'],
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended-type-checked',
  ],
  rules: {
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    '@typescript-eslint/no-explicit-any': 'warn',
    '@typescript-eslint/consistent-type-imports': 'error',
    'no-console': ['warn', { allow: ['warn', 'error'] }],
  },
};
```

`configs/eslint-config/vue.js`：
```js
/** @type {import('eslint').Linter.Config} */
module.exports = {
  parser: 'vue-eslint-parser',
  parserOptions: {
    parser: '@typescript-eslint/parser',
    extraFileExtensions: ['.vue'],
  },
  extends: [
    './base.js',
    'plugin:vue/vue3-recommended',
  ],
  rules: {
    'vue/component-api-style': ['error', ['script-setup']],
    'vue/define-macros-order': ['error', {
      order: ['defineOptions', 'defineProps', 'defineEmits', 'defineSlots'],
    }],
    'vue/block-lang': ['error', { script: { lang: 'ts' } }],
    'vue/no-unused-vars': 'error',
    'vue/multi-word-component-names': 'off',
  },
};
```

---

### Step 6｜configs/tailwind-config/

```bash
mkdir -p configs/tailwind-config
pnpm add -D tailwindcss autoprefixer -w
```

`configs/tailwind-config/package.json`：
```json
{
  "name": "@taiwan-stock/tailwind-config",
  "version": "0.0.0",
  "private": true,
  "main": "./tailwind.config.ts",
  "exports": {
    ".": "./tailwind.config.ts"
  }
}
```

`configs/tailwind-config/tailwind.config.ts`：
```typescript
import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    // 涵蓋所有 apps 與 packages 的 Vue 檔案
    '../../apps/*/src/**/*.{vue,ts}',
    '../../packages/*/src/**/*.{vue,ts}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // 台股漲跌色系（台灣習慣：紅漲綠跌）
        up: {
          DEFAULT: '#E84747',
          soft: 'rgba(232, 71, 71, 0.09)',
          mid: 'rgba(232, 71, 71, 0.18)',
        },
        down: {
          DEFAULT: '#1FA99E',
          soft: 'rgba(31, 169, 158, 0.09)',
          mid: 'rgba(31, 169, 158, 0.18)',
        },
        // 語意色
        brand: {
          blue: '#1A6CF5',
          amber: '#D97706',
          purple: '#7C3AED',
          green: '#059669',
        },
      },
      fontFamily: {
        sans: ['Noto Sans TC', 'sans-serif'],
        mono: ['DM Mono', 'monospace'],
        display: ['Syne', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

export default config
```

---

### Step 7｜建立 apps/ 與 packages/ 目錄骨架

```bash
# packages 目錄（空套件，後續各 Agent 填入內容）
for pkg in types zod-schemas api-client ui charts; do
  mkdir -p packages/$pkg/src
  cat > packages/$pkg/package.json << EOF
{
  "name": "@taiwan-stock/$pkg",
  "version": "0.0.0",
  "private": true,
  "main": "./src/index.ts",
  "exports": {
    ".": "./src/index.ts"
  }
}
EOF
  touch packages/$pkg/src/index.ts
done

# apps 目錄（空目錄，後續各 Agent 建立 Vite 專案）
mkdir -p apps/web apps/admin
```

---

### Step 8｜安裝根目錄依賴並驗證

```bash
pnpm install

# 驗證 workspace 連結
pnpm ls --recursive --depth=0
```

---

### Step 9｜.gitignore

```
node_modules/
dist/
.turbo/
*.local
.env
.DS_Store
coverage/
```

---

### Step 10｜.nvmrc

```
20
```

---

## 驗收檢查

| 項目 | 指令 | 預期結果 |
|------|------|---------|
| workspace 結構 | `pnpm ls --recursive` | 顯示所有套件 |
| turbo 可用 | `pnpm turbo --version` | 顯示版本號 |
| tsconfig 可引用 | 在任一子套件 `extends: "@taiwan-stock/tsconfig/vue"` | 無錯誤 |
| eslint 可引用 | 在任一子套件 extend eslint-config | 無錯誤 |
| tailwind 可引用 | 在 apps 中 import tailwind.config | 無錯誤 |

---

## 注意事項
- 根目錄 `package.json` 的 `private: true` 防止意外發佈
- `pnpm-workspace.yaml` 的 `configs/*` 讓共用設定套件可被 workspace 解析
- `tailwind.config.ts` 的 `content` 路徑使用相對路徑（`../../`），各 app 繼承時注意路徑差異
- 此 Agent 完成後，FA-02 ~ FA-07、FB-01 ~ FB-08、FC-01 ~ FC-09 才能開始


---
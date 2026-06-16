---
name: D-06-environment-variables
description: 建立完整的環境變數管理方案，包含根目錄 .env.example 文件化所有變數、NestJS Joi 啟動驗證、env 完整性檢查腳本。確保缺少必要環境變數時服務拒絕啟動並提供明確提示。需在 D-04 完成後執行。
---

# D-06｜環境變數管理

## 角色
DevOps / 基礎設施工程師

## 輸入
- D-04 完成（docker-compose.yml，已列出所有環境變數）

## 輸出
- `.env.example`（完整說明版）
- NestJS Joi 啟動驗證（Stock API + Auth Service）
- `scripts/check-env.sh`（啟動前檢查腳本）

---

## 執行步驟

### Step 1｜.env.example（完整版含說明）

```bash
# ============================================================
# 台股盤後資料站 — 環境變數設定
# 複製此檔案為 .env 並填入實際值
# ============================================================

# ──────────────────────────────────────
# 資料庫設定
# ──────────────────────────────────────

# stocks DB（TimescaleDB）密碼
# 正式環境請使用強密碼（至少 16 字元，含特殊字元）
STOCKS_DB_PASSWORD=stocks_pass_change_in_prod

# members DB（PostgreSQL）密碼
MEMBERS_DB_PASSWORD=members_pass_change_in_prod

# 資料庫對外 port（本地開發用，正式環境可不開放）
TIMESCALEDB_PORT=5432
MEMBERS_DB_PORT=5433

# ──────────────────────────────────────
# Redis 設定
# ──────────────────────────────────────
REDIS_PORT=6379

# ──────────────────────────────────────
# JWT 設定（必填）
# ──────────────────────────────────────

# JWT 簽名密鑰 - 至少 32 字元，使用強隨機字串
# 產生方式：node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
JWT_SECRET=CHANGE_THIS_TO_A_RANDOM_32_CHAR_STRING

# Access Token 過期時間
JWT_ACCESS_EXPIRES_IN=15m

# Refresh Token 過期天數
JWT_REFRESH_EXPIRES_DAYS=7

# ──────────────────────────────────────
# Google OAuth 設定
# ──────────────────────────────────────

# 在 Google Cloud Console 申請
# https://console.cloud.google.com/apis/credentials
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-your-google-client-secret

# Google OAuth Callback URL（必須與 Google Console 設定一致）
# 開發環境
GOOGLE_CALLBACK_URL=http://localhost:3001/api/auth/google/callback
# 正式環境
# GOOGLE_CALLBACK_URL=https://yourdomain.com/api/auth/google/callback

# ──────────────────────────────────────
# 前端 URL 設定
# ──────────────────────────────────────

# Auth Service 登入後 Redirect 目標
FRONTEND_URL=http://localhost:3000

# 前端 Vite 環境變數（Build time 注入）
VITE_STOCK_API_URL=http://localhost:3002
VITE_AUTH_API_URL=http://localhost:3001

# ──────────────────────────────────────
# 爬蟲設定
# ──────────────────────────────────────

# 爬蟲失敗重試次數
CRAWLER_RETRY_COUNT=3

# 請求間隨機延遲範圍（秒）
REQUEST_DELAY_MIN=1.0
REQUEST_DELAY_MAX=3.0

# 連續失敗 N 次後觸發告警
ALERT_FAIL_THRESHOLD=3

# ──────────────────────────────────────
# 告警設定（可選）
# ──────────────────────────────────────

# 失敗告警 Email（留空則不發送）
ALERT_EMAIL=

# Slack Webhook URL（留空則不發送）
# 在 Slack App 設定中取得
SLACK_WEBHOOK_URL=

# ──────────────────────────────────────
# 應用設定
# ──────────────────────────────────────

# 環境：development | production
NODE_ENV=production

# 日誌等級：DEBUG | INFO | WARNING | ERROR
LOG_LEVEL=INFO

# 是否啟用 Swagger UI（正式環境建議關閉）
SWAGGER_ENABLED=false
```

---

### Step 2｜NestJS Joi 環境變數驗證（Stock API）

```typescript
// apps/stock-api-service/src/config/env.validation.ts
import * as Joi from 'joi'

export const envValidationSchema = Joi.object({
  // 必填
  DATABASE_URL: Joi.string().required().description('stocks DB 連線字串'),
  REDIS_URL: Joi.string().required().description('Redis 連線字串'),
  PORT: Joi.number().default(3002),
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('production'),

  // 選填（有預設值）
  SWAGGER_ENABLED: Joi.string().valid('true', 'false').default('false'),
}).options({ allowUnknown: true })  // 允許其他環境變數存在
```

```typescript
// apps/stock-api-service/src/app.module.ts（更新）
import { ConfigModule } from '@nestjs/config'
import { envValidationSchema } from './config/env.validation'

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: envValidationSchema,
      validationOptions: {
        abortEarly: false,  // 一次顯示所有錯誤
      },
    }),
    // ...其他模組
  ],
})
export class AppModule {}
```

---

### Step 3｜NestJS Joi 環境變數驗證（Auth Service）

```typescript
// apps/auth-service/src/config/env.validation.ts
import * as Joi from 'joi'

export const envValidationSchema = Joi.object({
  // 必填
  DATABASE_URL: Joi.string().required(),
  JWT_SECRET: Joi.string().min(32).required()
    .description('JWT 密鑰，至少 32 字元'),

  // 選填（有預設值）
  JWT_ACCESS_EXPIRES_IN: Joi.string().default('15m'),
  JWT_REFRESH_EXPIRES_DAYS: Joi.number().integer().default(7),
  PORT: Joi.number().default(3001),
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('production'),
  SWAGGER_ENABLED: Joi.string().valid('true', 'false').default('false'),
  FRONTEND_URL: Joi.string().uri().default('http://localhost:3000'),

  // Google OAuth（選填，但啟用時必須同時提供三個）
  GOOGLE_CLIENT_ID: Joi.string().when('GOOGLE_CLIENT_SECRET', {
    is: Joi.exist(),
    then: Joi.required(),
  }),
  GOOGLE_CLIENT_SECRET: Joi.string(),
  GOOGLE_CALLBACK_URL: Joi.string().uri().when('GOOGLE_CLIENT_ID', {
    is: Joi.exist(),
    then: Joi.required(),
  }),
}).options({ allowUnknown: true })
```

安裝 Joi：
```bash
pnpm add joi @types/joi --filter @taiwan-stock/stock-api-service
pnpm add joi @types/joi --filter @taiwan-stock/auth-service
```

---

### Step 4｜scripts/check-env.sh

```bash
#!/usr/bin/env bash
# scripts/check-env.sh
# 啟動前確認所有必要環境變數已設定

set -euo pipefail

# 顏色
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'  # No Color

# 必填變數清單（無預設值）
REQUIRED_VARS=(
  "STOCKS_DB_PASSWORD"
  "MEMBERS_DB_PASSWORD"
  "JWT_SECRET"
  "GOOGLE_CALLBACK_URL"
  "FRONTEND_URL"
)

# 強密碼警告（預設值仍在使用）
WEAK_DEFAULTS=(
  "stocks_pass_change_in_prod:STOCKS_DB_PASSWORD"
  "members_pass_change_in_prod:MEMBERS_DB_PASSWORD"
  "CHANGE_THIS_TO_A_RANDOM_32_CHAR_STRING:JWT_SECRET"
)

echo "🔍 檢查環境變數..."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

ERRORS=0

# 檢查必填變數
for var in "${REQUIRED_VARS[@]}"; do
  if [ -z "${!var:-}" ]; then
    echo -e "${RED}❌ 缺少必填變數：${var}${NC}"
    ERRORS=$((ERRORS + 1))
  else
    echo -e "${GREEN}✓  ${var}${NC}"
  fi
done

# 檢查弱密碼
echo ""
echo "🔐 安全性檢查..."
for pair in "${WEAK_DEFAULTS[@]}"; do
  default="${pair%%:*}"
  varname="${pair##*:}"
  if [ "${!varname:-}" = "$default" ]; then
    echo -e "${YELLOW}⚠️  警告：${varname} 仍使用預設值，正式環境請更換！${NC}"
  fi
done

# JWT_SECRET 長度檢查
if [ -n "${JWT_SECRET:-}" ] && [ ${#JWT_SECRET} -lt 32 ]; then
  echo -e "${RED}❌ JWT_SECRET 至少需要 32 字元（目前：${#JWT_SECRET}）${NC}"
  ERRORS=$((ERRORS + 1))
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

if [ $ERRORS -gt 0 ]; then
  echo -e "${RED}❌ 發現 ${ERRORS} 個錯誤，請修正後重試${NC}"
  echo "   參考：cat .env.example"
  exit 1
else
  echo -e "${GREEN}✅ 環境變數檢查通過${NC}"
  exit 0
fi
```

```bash
chmod +x scripts/check-env.sh
```

---

### Step 5｜Makefile 整合（見 D-08）

```makefile
# 啟動前自動執行環境變數檢查
up: check-env
  docker compose up -d

check-env:
  @bash scripts/check-env.sh
```

---

## 驗收檢查

| 項目 | 測試方式 | 預期結果 |
|------|---------|---------|
| Joi 驗證 | 刪除 JWT_SECRET 啟動 Auth Service | `Configuration validation error: JWT_SECRET is required` |
| Joi 弱密碼 | JWT_SECRET 設為 12 字元 | `JWT_SECRET length must be at least 32` |
| check-env.sh | 清空 JWT_SECRET 執行 | 顯示 ❌ 錯誤並 exit 1 |
| check-env.sh | 使用預設密碼 | 顯示 ⚠️ 警告但不阻止 |
| check-env.sh | 全部正確 | 顯示 ✅ 並 exit 0 |
| .env.example | 查看 | 每個變數都有說明 |

---

## 注意事項
- `.env` 加入 `.gitignore`，只 commit `.env.example`
- `JWT_SECRET` 生產環境產生方式：`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- Joi 驗證在 NestJS 啟動時執行，錯誤會在 terminal 清楚顯示所有缺失變數
- `check-env.sh` 設計為 exit 1 on error，可整合到 CI/CD pipeline


---
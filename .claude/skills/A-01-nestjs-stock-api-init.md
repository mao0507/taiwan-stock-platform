---
name: A-01-nestjs-stock-api-init
description: 初始化 NestJS Stock API Service 專案骨架。當需要建立 stock-api-service 專案、安裝 typeorm/swagger/redis/class-validator 等依賴、繼承共用 tsconfig 與 eslint 設定、建立 .env.example、設定 main.ts 時使用此 skill。確保 pnpm dev 可正常啟動且 lint 無錯誤。
---

# A-01｜Stock API Service 專案初始化

## 角色
後端工程師 A — Stock API Service

## 輸入
- 共用 `configs/tsconfig/nestjs.json`
- 共用 `configs/eslint-config/nestjs.js`
- Monorepo 根目錄已完成（FA-01 完成後）

## 輸出
- 可啟動的 NestJS 專案骨架（port 3002）
- lint / type-check 無錯誤

---

## 執行步驟

### Step 1｜建立專案
```bash
cd apps
nest new stock-api-service --package-manager pnpm --language typescript
```

移除 NestJS 預設不需要的檔案（`.eslintrc.js` 舊版、`prettier` 若要統一管理）。

---

### Step 2｜安裝依賴
```bash
# 資料庫
pnpm add @nestjs/typeorm typeorm pg

# 快取
pnpm add ioredis @nestjs/cache-manager

# API 文件
pnpm add @nestjs/swagger swagger-ui-express

# 驗證
pnpm add class-validator class-transformer

# 環境設定與安全
pnpm add @nestjs/config helmet compression

# 型別
pnpm add -D @types/pg @types/compression @types/node
```

---

### Step 3｜設定 tsconfig.json
```json
{
  "extends": "../../configs/tsconfig/nestjs.json",
  "compilerOptions": {
    "baseUrl": "./",
    "paths": {
      "@/*": ["src/*"]
    },
    "outDir": "./dist",
    "rootDir": "./src"
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

---

### Step 4｜設定 .eslintrc.js
```js
module.exports = {
  extends: ['../../configs/eslint-config/nestjs.js'],
  parserOptions: {
    project: './tsconfig.json',
    tsconfigRootDir: __dirname,
  },
};
```

---

### Step 5｜設定 .env.example
```
# Database
DATABASE_URL=postgresql://stocks_user:stocks_pass@localhost:5432/stocks_db

# Redis
REDIS_URL=redis://localhost:6379

# Server
PORT=3002
NODE_ENV=development

# Swagger（false = 關閉文件，建議 production 關閉）
SWAGGER_ENABLED=true
```

---

### Step 6｜設定 main.ts
```typescript
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  const port = config.get<number>('PORT') ?? 3002;
  await app.listen(port);

  console.log(`Stock API running on port ${port}`);
}
bootstrap();
```

---

### Step 7｜設定 AppModule
```typescript
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
  ],
})
export class AppModule {}
```

---

### Step 8｜加入 package.json scripts
```json
{
  "scripts": {
    "dev": "nest start --watch",
    "build": "nest build",
    "start": "node dist/main",
    "lint": "eslint src --ext .ts --max-warnings 0",
    "type-check": "tsc --noEmit"
  }
}
```

---

### Step 9｜加入 turbo.json pipeline（根目錄）
確認根目錄 turbo.json 的 `pipeline` 包含此服務：
```json
{
  "pipeline": {
    "build": { "dependsOn": ["^build"], "outputs": ["dist/**"] },
    "dev": { "cache": false, "persistent": true },
    "lint": { "outputs": [] },
    "type-check": { "outputs": [] }
  }
}
```

---

## 驗收檢查

| 項目 | 指令 | 預期結果 |
|------|------|---------|
| 服務啟動 | `pnpm dev` | 顯示 `Stock API running on port 3002` |
| 健康確認 | `curl localhost:3002` | 回傳 200 |
| Lint | `pnpm lint` | 0 warnings, 0 errors |
| 型別檢查 | `pnpm type-check` | 無錯誤輸出 |

---

## 注意事項
- `tsconfig.json` 必須繼承共用設定，不可直接 copy 內容（確保設定集中管理）
- `ConfigModule.forRoot({ isGlobal: true })` 確保所有子模組可直接注入 `ConfigService`
- `.env` 不加入 git，只 commit `.env.example`
- 此 Agent 完成後，後續 A-02 ~ A-11 才能開始


---
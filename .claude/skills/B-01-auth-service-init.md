---
name: B-01-auth-service-init
description: 初始化 NestJS Auth Service 專案骨架。當需要建立 auth-service、安裝 passport/jwt/bcrypt/google-oauth20 等依賴、繼承共用 tsconfig/eslint、建立 .env.example 時使用此 skill。確保 pnpm dev 可正常啟動（port 3001）且 lint 無錯誤。
---

# B-01｜Auth Service 專案初始化

## 角色
後端工程師 B — Auth Service

## 輸入
- 共用 `configs/tsconfig/nestjs.json`
- 共用 `configs/eslint-config/nestjs.js`
- Monorepo 根目錄已完成（FA-01 完成後）

## 輸出
- 可啟動的 NestJS Auth Service 骨架（port 3001）
- lint / type-check 無錯誤

---

## 執行步驟

### Step 1｜建立專案
```bash
cd apps
nest new auth-service --package-manager pnpm --language typescript
```

---

### Step 2｜安裝依賴
```bash
# 資料庫
pnpm add @nestjs/typeorm typeorm pg

# 認證核心
pnpm add @nestjs/jwt @nestjs/passport passport passport-jwt passport-local
pnpm add -D @types/passport-jwt @types/passport-local

# Google OAuth
pnpm add passport-google-oauth20
pnpm add -D @types/passport-google-oauth20

# 密碼加密
pnpm add bcrypt
pnpm add -D @types/bcrypt

# API 文件
pnpm add @nestjs/swagger swagger-ui-express

# 驗證與設定
pnpm add class-validator class-transformer @nestjs/config helmet

# UUID
pnpm add uuid
pnpm add -D @types/uuid
```

---

### Step 3｜tsconfig.json
```json
{
  "extends": "../../configs/tsconfig/nestjs.json",
  "compilerOptions": {
    "baseUrl": "./",
    "paths": { "@/*": ["src/*"] },
    "outDir": "./dist",
    "rootDir": "./src"
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

---

### Step 4｜.eslintrc.js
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

### Step 5｜.env.example
```
# Database（members DB）
DATABASE_URL=postgresql://members_user:members_pass@localhost:5433/members_db

# JWT
JWT_SECRET=your-super-secret-jwt-key-min-32-chars
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_DAYS=7

# Google OAuth
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_CALLBACK_URL=http://localhost:3001/api/auth/google/callback

# Frontend（OAuth redirect 目標）
FRONTEND_URL=http://localhost:3000

# Server
PORT=3001
NODE_ENV=development

# Swagger
SWAGGER_ENABLED=true
```

---

### Step 6｜main.ts
```typescript
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from '@/common/filters/http-exception.filter';
import { LoggingInterceptor } from '@/common/interceptors/logging.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  const logger = new Logger('Bootstrap');

  app.useGlobalFilters(new GlobalExceptionFilter());
  app.useGlobalInterceptors(new LoggingInterceptor());
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // Swagger
  if (config.get('SWAGGER_ENABLED') !== 'false') {
    const docConfig = new DocumentBuilder()
      .setTitle('Auth API')
      .setDescription('會員註冊、登入（一般 + Google OAuth）、JWT 管理、自選股')
      .setVersion('1.0.0')
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        'access-token',
      )
      .addTag('認證', '註冊、登入、Token 刷新、登出')
      .addTag('Google OAuth', 'Google 第三方登入')
      .addTag('使用者', '個人資料管理')
      .addTag('自選股', '自選股 CRUD')
      .addTag('系統', '健康檢查')
      .build();

    const document = SwaggerModule.createDocument(app, docConfig);
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: { persistAuthorization: true },
    });
    logger.log('Swagger UI available at /api/docs');
  }

  const port = config.get<number>('PORT') ?? 3001;
  await app.listen(port);
  logger.log(`Auth Service running on port ${port}`);
}
bootstrap();
```

---

### Step 7｜AppModule 骨架
```typescript
// src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: '.env' }),
  ],
})
export class AppModule {}
```

---

### Step 8｜package.json scripts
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

### Step 9｜共用基礎設施模組（複製自 Stock API）

建立以下兩個檔案（與 A-04 相同邏輯，獨立在此服務內）：

```
src/
└── common/
    ├── filters/
    │   └── http-exception.filter.ts   ← 同 A-04 Step 2
    ├── interceptors/
    │   └── logging.interceptor.ts     ← 同 A-04 Step 1
    └── health/
        └── health.controller.ts       ← 同 A-04 Step 3
```

---

## 驗收檢查

| 項目 | 指令 | 預期結果 |
|------|------|---------|
| 服務啟動 | `pnpm dev` | `Auth Service running on port 3001` |
| 健康確認 | `GET /health` | `{ "status": "ok" }` |
| Swagger | 瀏覽 `/api/docs` | 頁面顯示 Auth API 文件 |
| Lint | `pnpm lint` | 0 warnings, 0 errors |
| 型別檢查 | `pnpm type-check` | 無錯誤 |

---

## 注意事項
- Auth Service 使用獨立的 members DB（port 5433），不與 stocks DB 共用
- `JWT_SECRET` 至少 32 字元，正式環境使用強隨機字串
- Google OAuth 憑證申請見 B-06 詳細步驟
- 此 Agent 完成後，B-02 ~ B-08 才能開始


---
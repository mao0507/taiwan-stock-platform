---
name: A-05-stock-api-swagger-setup
description: 建立 Stock API Service 的 Swagger 文件設定。當需要設定 DocumentBuilder、BearerAuth、Swagger UI 路徑、ApiTags/ApiOperation/ApiResponse 裝飾器規範時使用此 skill。需在 A-01 完成後執行。
---

# A-05｜Swagger 文件設定

## 角色
後端工程師 A — Stock API Service

## 輸入
- A-01 完成（NestJS 專案骨架）
- `@nestjs/swagger` 已安裝

## 輸出
- `/api/docs` 可瀏覽的 Swagger UI
- Swagger 裝飾器使用規範（供 A-06 ~ A-11 遵循）

---

## 執行步驟

### Step 1｜main.ts 加入 Swagger 設定

```typescript
// src/main.ts
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { LoggingInterceptor } from '@/common/interceptors/logging.interceptor';
import { GlobalExceptionFilter } from '@/common/filters/http-exception.filter';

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

  // ── Swagger（僅非 production 環境啟用）──
  const swaggerEnabled = config.get<string>('SWAGGER_ENABLED') !== 'false';
  if (swaggerEnabled) {
    const docConfig = new DocumentBuilder()
      .setTitle('台股行情 API')
      .setDescription(
        '提供大盤總覽、個股行情（K線）、三大法人、融資融券、選股篩選、個股新聞等盤後資料。\n\n' +
        '資料來源：TWSE、TPEX、MOPS、鉅亨網、Yahoo 股市'
      )
      .setVersion('1.0.0')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: '請輸入 Auth Service 回傳的 access_token',
        },
        'access-token', // 與 @ApiBearerAuth('access-token') 對應
      )
      .addServer('http://localhost:3002', '本地開發')
      .addServer('https://api.yourdomain.com', '正式環境')
      .addTag('系統', '健康檢查')
      .addTag('大盤', '加權指數、類股熱力圖、歷史走勢')
      .addTag('個股', '股票搜尋、K線、法人、融資券、新聞')
      .addTag('法人', '三大法人排行、連買連賣篩選')
      .addTag('融資融券', '融資增減排行、高券資比篩選')
      .addTag('選股', '多條件選股篩選器')
      .addTag('新聞', '市場新聞、MOPS 重大訊息')
      .build();

    const document = SwaggerModule.createDocument(app, docConfig);
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: {
        persistAuthorization: true,   // 重整頁面後保留 JWT token
        displayRequestDuration: true, // 顯示請求耗時
        filter: true,                 // 啟用 API 搜尋框
        docExpansion: 'none',         // 預設收合所有 API
      },
      customSiteTitle: '台股行情 API Docs',
    });

    logger.log('Swagger UI available at /api/docs');
  }

  const port = config.get<number>('PORT') ?? 3002;
  await app.listen(port);
  logger.log(`Stock API running on port ${port}`);
}
bootstrap();
```

---

### Step 2｜共用 Response DTO 基礎類別

```typescript
// src/common/dto/api-response.dto.ts
import { ApiProperty } from '@nestjs/swagger';

export class ApiSuccessResponseDto<T> {
  @ApiProperty({ example: true })
  success: boolean;

  data: T;

  @ApiProperty({ example: '2025-01-01T14:30:00.000Z' })
  timestamp: string;
}

export class PaginationMetaDto {
  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 20 })
  limit: number;

  @ApiProperty({ example: 950 })
  total: number;

  @ApiProperty({ example: 48 })
  totalPages: number;
}

export class PaginatedResponseDto<T> {
  @ApiProperty({ isArray: true })
  items: T[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}
```

---

### Step 3｜Swagger 裝飾器使用規範

以下為 A-06 ~ A-11 各模組必須遵循的裝飾器規範：

#### Controller 層級
```typescript
import { ApiTags } from '@nestjs/swagger';

@ApiTags('大盤')              // ← 對應 DocumentBuilder.addTag() 的名稱
@Controller('api/market')
export class MarketController {}
```

#### 每支 API 路由
```typescript
import {
  ApiOperation, ApiResponse, ApiQuery,
  ApiParam, ApiBearerAuth,
} from '@nestjs/swagger';

@Get('overview')
@ApiOperation({
  summary: '取得大盤總覽',
  description: '回傳最新一筆加權指數、漲跌家數、成交值資料。資料於每日 14:35 更新。',
})
@ApiResponse({
  status: 200,
  description: '成功',
  type: MarketOverviewResponseDto,
})
@ApiResponse({
  status: 500,
  description: '伺服器錯誤',
})
getOverview() {}
```

#### Query 參數
```typescript
@Get('history')
@ApiQuery({ name: 'from', required: false, example: '2025-01-01', description: '起始日期（YYYY-MM-DD）' })
@ApiQuery({ name: 'to', required: false, example: '2025-12-31', description: '結束日期（YYYY-MM-DD）' })
@ApiQuery({
  name: 'interval',
  required: false,
  enum: ['daily', 'weekly', 'monthly'],
  example: 'daily',
})
getHistory() {}
```

#### Path 參數
```typescript
@Get(':id')
@ApiParam({ name: 'id', example: '2330', description: '股票代號' })
getStock(@Param('id') id: string) {}
```

#### 需要 JWT 的路由
```typescript
@Get('watchlist')
@ApiBearerAuth('access-token')   // ← 與 DocumentBuilder.addBearerAuth() 的第二參數一致
@UseGuards(JwtAuthGuard)
getWatchlist() {}
```

---

### Step 4｜DTO 的 ApiProperty 規範

```typescript
// 每個 Response DTO 的屬性都需加上 @ApiProperty
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class QuoteItemDto {
  @ApiProperty({ example: '2025-01-01', description: '交易日期' })
  date: string;

  @ApiProperty({ example: 950.0, description: '開盤價' })
  open: number;

  @ApiProperty({ example: 955.0, description: '最高價' })
  high: number;

  @ApiProperty({ example: 928.0, description: '最低價' })
  low: number;

  @ApiProperty({ example: 950.0, description: '收盤價' })
  close: number;

  @ApiProperty({ example: 45213, description: '成交量（張）' })
  volume: number;

  @ApiPropertyOptional({ example: 2.35, description: '漲跌幅（%），當日無交易為 null' })
  changePct: number | null;
}
```

---

### Step 5｜.env.example 加入 Swagger 控制

```
# Swagger
SWAGGER_ENABLED=true   # production 設為 false 關閉文件
```

---

## Swagger UI 功能說明

| 功能 | 位置 | 說明 |
|------|------|------|
| JWT 輸入 | 右上角 Authorize | 輸入 access_token 後所有需驗證的 API 自動帶 header |
| API 搜尋 | 頂部搜尋框 | 快速找到特定 API |
| 請求耗時 | 每次 Execute 後 | 顯示實際請求時間 |
| 分組收合 | 點擊 Tag 標題 | 依功能分組顯示 |

---

## 驗收檢查

| 項目 | 方式 | 預期結果 |
|------|------|---------|
| Swagger UI | 瀏覽 `/api/docs` | 頁面正常顯示，含所有 Tag |
| JWT 授權 | 點擊 Authorize，輸入 token | 後續請求自動帶 Authorization header |
| 非 production | `NODE_ENV=production pnpm start` | `/api/docs` 回傳 404 |
| 搜尋框 | 輸入 `market` | 過濾只顯示大盤相關 API |

---

## 注意事項
- `SWAGGER_ENABLED=false` 讓正式環境關閉 Swagger，避免洩漏 API 結構
- `persistAuthorization: true` 讓開發時不需每次重整都重新輸入 JWT
- A-06 ~ A-11 的每支 API 都必須加上 `@ApiOperation`、`@ApiResponse`，不可省略
- Response DTO 的每個欄位都需加 `@ApiProperty`，否則 Swagger 文件不顯示欄位說明


---
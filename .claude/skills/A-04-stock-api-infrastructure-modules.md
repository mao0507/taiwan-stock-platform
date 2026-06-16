---
name: A-04-stock-api-infrastructure-modules
description: 建立 Stock API Service 的基礎設施模組，包含 LoggingInterceptor、HttpExceptionFilter、ValidationPipe。當需要統一 API 錯誤格式、請求 log、DTO 驗證、健康檢查端點時使用此 skill。需在 A-01 完成後執行。
---

# A-04｜基礎設施模組

## 角色
後端工程師 A — Stock API Service

## 輸入
- A-01 完成（NestJS 專案骨架）

## 輸出
- `LoggingInterceptor`（記錄每個 request 的 method / path / status / 耗時）
- `HttpExceptionFilter`（統一錯誤回應格式）
- 全域 `ValidationPipe`（DTO 自動轉型 + 白名單）
- `GET /health` 健康檢查端點

---

## 目錄結構

```
src/
├── common/
│   ├── interceptors/
│   │   └── logging.interceptor.ts
│   ├── filters/
│   │   └── http-exception.filter.ts
│   └── health/
│       └── health.controller.ts
```

---

## 執行步驟

### Step 1｜LoggingInterceptor

```typescript
// src/common/interceptors/logging.interceptor.ts
import {
  Injectable, NestInterceptor, ExecutionContext,
  CallHandler, Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest();
    const { method, path, ip } = req;
    const start = Date.now();

    // 略過 health check log
    if (path === '/health') return next.handle();

    return next.handle().pipe(
      tap({
        next: () => {
          const res = context.switchToHttp().getResponse();
          const ms = Date.now() - start;
          this.logger.log(`${method} ${path} ${res.statusCode} ${ms}ms [${ip}]`);
        },
        error: (err) => {
          const ms = Date.now() - start;
          this.logger.warn(`${method} ${path} ${err.status ?? 500} ${ms}ms [${ip}]`);
        },
      }),
    );
  }
}
```

---

### Step 2｜HttpExceptionFilter

```typescript
// src/common/filters/http-exception.filter.ts
import {
  ExceptionFilter, Catch, ArgumentsHost,
  HttpException, HttpStatus, Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
  timestamp: string;
  path: string;
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_SERVER_ERROR';
    let message = '伺服器發生錯誤，請稍後再試';
    let details: unknown;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exRes = exception.getResponse();

      if (typeof exRes === 'object' && exRes !== null) {
        const r = exRes as Record<string, unknown>;
        message = (r['message'] as string) ?? exception.message;
        details = Array.isArray(r['message']) ? r['message'] : undefined;
      } else {
        message = exRes as string;
      }

      code = this.statusToCode(status);
    } else {
      // 未知錯誤：記錄 stack trace 但不對外洩漏
      this.logger.error('Unhandled exception', exception);
    }

    const body: ErrorResponse = {
      success: false,
      error: { code, message, details },
      timestamp: new Date().toISOString(),
      path: req.url,
    };

    res.status(status).json(body);
  }

  private statusToCode(status: number): string {
    const map: Record<number, string> = {
      400: 'BAD_REQUEST',
      401: 'UNAUTHORIZED',
      403: 'FORBIDDEN',
      404: 'NOT_FOUND',
      409: 'CONFLICT',
      422: 'UNPROCESSABLE_ENTITY',
      429: 'TOO_MANY_REQUESTS',
      500: 'INTERNAL_SERVER_ERROR',
    };
    return map[status] ?? 'UNKNOWN_ERROR';
  }
}
```

---

### Step 3｜Health Controller

```typescript
// src/common/health/health.controller.ts
import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';

@ApiTags('系統')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOperation({ summary: '健康檢查', description: 'Docker healthcheck 使用' })
  check(): { status: string; timestamp: string } {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }
}
```

---

### Step 4｜全域套用至 main.ts

```typescript
// src/main.ts
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { LoggingInterceptor } from '@/common/interceptors/logging.interceptor';
import { GlobalExceptionFilter } from '@/common/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  const logger = new Logger('Bootstrap');

  // 全域 Filter（最先套用，捕捉所有例外）
  app.useGlobalFilters(new GlobalExceptionFilter());

  // 全域 Interceptor
  app.useGlobalInterceptors(new LoggingInterceptor());

  // 全域 ValidationPipe
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,               // 自動轉換型別（string → number 等）
      whitelist: true,               // 移除未定義欄位
      forbidNonWhitelisted: true,    // 未知欄位拋出 400
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  const port = config.get<number>('PORT') ?? 3002;
  await app.listen(port);
  logger.log(`Stock API running on port ${port}`);
}
bootstrap();
```

---

### Step 5｜掛載 HealthController 至 AppModule

```typescript
// src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from '@/common/database/database.module';
import { RedisModule } from '@/common/redis/redis.module';
import { HealthController } from '@/common/health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    RedisModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
```

---

## 統一錯誤格式範例

### 400 Bad Request（DTO 驗證失敗）
```json
{
  "success": false,
  "error": {
    "code": "BAD_REQUEST",
    "message": "Validation failed",
    "details": [
      "stockId must be a string",
      "days must be a positive integer"
    ]
  },
  "timestamp": "2025-01-01T14:30:00.000Z",
  "path": "/api/stocks/abc/quote"
}
```

### 404 Not Found
```json
{
  "success": false,
  "error": {
    "code": "NOT_FOUND",
    "message": "找不到股票代號 9999"
  },
  "timestamp": "2025-01-01T14:30:00.000Z",
  "path": "/api/stocks/9999"
}
```

---

## 驗收檢查

| 項目 | 方式 | 預期結果 |
|------|------|---------|
| 健康檢查 | `GET /health` | `{ "status": "ok" }` |
| 錯誤格式 | 請求不存在路由 | 統一 JSON 格式含 success/error/timestamp |
| DTO 驗證 | 傳入錯誤型別參數 | 400 + details 陣列 |
| Request log | 呼叫任意 API | log 顯示 method/path/status/ms |
| Health 不 log | `GET /health` | log 中無此請求 |

---

## 注意事項
- `GlobalExceptionFilter` 使用 `@Catch()`（無參數）捕捉所有例外，包含非 HttpException
- 未知例外（500）只記錄 log，不對外回傳 stack trace
- `ValidationPipe` 的 `transform: true` 讓 Query 參數自動從 string 轉為 number/boolean
- Filter 與 Interceptor 的套用順序：Filter 在最外層，Interceptor 在內層


---
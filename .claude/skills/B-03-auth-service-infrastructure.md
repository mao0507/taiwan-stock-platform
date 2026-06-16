---
name: B-03-auth-service-infrastructure
description: 建立 Auth Service 的基礎設施模組，包含 HttpExceptionFilter、ValidationPipe、健康檢查端點。Swagger 設定已內含於 B-01 的 main.ts 中，此 skill 專注於統一錯誤格式與全域管道設定。需在 B-01 完成後執行，與 B-02 可並行。
---

# B-03｜基礎設施模組

## 角色
後端工程師 B — Auth Service

## 輸入
- B-01 完成（Auth Service 骨架）

## 輸出
- `GlobalExceptionFilter`（Auth 專用統一錯誤格式）
- `LoggingInterceptor`（請求 log）
- 全域 `ValidationPipe`
- `GET /health` 端點
- 密碼強度自訂 Validator

---

## 目錄結構

```
src/
└── common/
    ├── filters/
    │   └── http-exception.filter.ts
    ├── interceptors/
    │   └── logging.interceptor.ts
    ├── validators/
    │   └── is-strong-password.validator.ts
    └── health/
        └── health.controller.ts
```

---

## 執行步驟

### Step 1｜GlobalExceptionFilter（Auth 版）

```typescript
// src/common/filters/http-exception.filter.ts
import {
  ExceptionFilter, Catch, ArgumentsHost,
  HttpException, HttpStatus, Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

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
      code = this.toCode(status);
    } else {
      this.logger.error('Unhandled exception', exception);
    }

    res.status(status).json({
      success: false,
      error: { code, message, details },
      timestamp: new Date().toISOString(),
      path: req.url,
    });
  }

  private toCode(status: number): string {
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

### Step 2｜LoggingInterceptor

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
    const req = context.switchToHttp().getRequest<{ method: string; path: string; ip: string }>();
    const { method, path, ip } = req;
    const start = Date.now();

    if (path === '/health') return next.handle();

    return next.handle().pipe(
      tap({
        next: () => {
          const res = context.switchToHttp().getResponse<{ statusCode: number }>();
          this.logger.log(`${method} ${path} ${res.statusCode} ${Date.now() - start}ms [${ip}]`);
        },
        error: (err: { status?: number }) => {
          this.logger.warn(`${method} ${path} ${err.status ?? 500} ${Date.now() - start}ms [${ip}]`);
        },
      }),
    );
  }
}
```

---

### Step 3｜自訂密碼強度 Validator

```typescript
// src/common/validators/is-strong-password.validator.ts
import {
  registerDecorator, ValidationOptions,
  ValidatorConstraint, ValidatorConstraintInterface,
} from 'class-validator';

@ValidatorConstraint({ name: 'isStrongPassword', async: false })
export class IsStrongPasswordConstraint implements ValidatorConstraintInterface {
  validate(password: string): boolean {
    if (!password || typeof password !== 'string') return false;
    const hasMinLength = password.length >= 8;
    const hasUppercase = /[A-Z]/.test(password);
    const hasLowercase = /[a-z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    return hasMinLength && hasUppercase && hasLowercase && hasNumber;
  }

  defaultMessage(): string {
    return '密碼至少 8 字元，且需包含大寫字母、小寫字母與數字';
  }
}

export function IsStrongPassword(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName,
      options: validationOptions,
      constraints: [],
      validator: IsStrongPasswordConstraint,
    });
  };
}
```

---

### Step 4｜Health Controller

```typescript
// src/common/health/health.controller.ts
import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';

@ApiTags('系統')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOperation({ summary: '健康檢查' })
  check() {
    return { status: 'ok', timestamp: new Date().toISOString(), service: 'auth-service' };
  }
}
```

---

### Step 5｜更新 main.ts 套用全域設定

確認 B-01 建立的 `main.ts` 已包含：

```typescript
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
```

---

### Step 6｜更新 AppModule 加入 HealthController

```typescript
// src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from '@/common/database/database.module';
import { HealthController } from '@/common/health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
```

---

## 驗收檢查

| 項目 | 方式 | 預期結果 |
|------|------|---------|
| 健康檢查 | `GET /health` | `{ status: "ok", service: "auth-service" }` |
| 錯誤格式 | 呼叫不存在路由 | `{ success: false, error: { code, message } }` |
| 密碼驗證 | 測試 `IsStrongPassword` | `abc` 不通過，`Abc123456` 通過 |
| 請求 log | 呼叫任意 API | log 顯示 method/path/status/ms |

---

## 密碼強度規則

| 規則 | 範例（通過）| 範例（不通過）|
|------|-----------|--------------|
| 至少 8 字元 | `Abc12345` | `Abc123` |
| 含大寫字母 | `Abc12345` | `abc12345` |
| 含小寫字母 | `Abc12345` | `ABC12345` |
| 含數字 | `Abc12345` | `AbcDefGh` |

---

## 注意事項
- `IsStrongPassword` 是可重用的 decorator，B-05 的 `RegisterDto` 會使用
- Google 登入的 `RegisterDto` 不需要 password（optional），因此 validator 只在有值時執行
- Auth 服務的健康檢查多了 `service: "auth-service"` 欄位，方便 Docker healthcheck 區分服務


---
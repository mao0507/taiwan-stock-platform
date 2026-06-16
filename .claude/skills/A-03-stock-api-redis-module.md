---
name: A-03-stock-api-redis-module
description: 建立 Stock API Service 的 RedisModule 與 CacheInterceptor。當需要設定 ioredis 連線、key prefix、retry strategy、自動快取 GET 請求、訂閱 crawler:done Redis channel 清除快取時使用此 skill。需在 A-01 完成後執行，與 A-02 可並行。
---

# A-03｜Redis 快取模組

## 角色
後端工程師 A — Stock API Service

## 輸入
- A-01 完成（NestJS 專案骨架）
- `.env` 中的 `REDIS_URL`

## 輸出
- `RedisModule`（全域可注入的 `RedisService`）
- `CacheInterceptor`（自動快取 GET 請求，crawler 通知後清除快取）

---

## 目錄結構

```
src/
├── common/
│   └── redis/
│       ├── redis.module.ts
│       ├── redis.service.ts
│       └── cache.interceptor.ts
```

---

## 執行步驟

### Step 1｜RedisService

```typescript
// src/common/redis/redis.service.ts
import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis;

  constructor(private config: ConfigService) {}

  onModuleInit() {
    const url = this.config.get<string>('REDIS_URL', 'redis://localhost:6379');

    this.client = new Redis(url, {
      keyPrefix: 'stock-api:',
      retryStrategy: (times) => {
        if (times > 3) {
          this.logger.error('Redis connection failed after 3 retries');
          return null; // 停止重試
        }
        return Math.min(times * 500, 2000); // 0.5s / 1s / 2s
      },
      lazyConnect: false,
    });

    this.client.on('connect', () => this.logger.log('Redis connected'));
    this.client.on('error', (err) => this.logger.error('Redis error', err));
  }

  onModuleDestroy() {
    this.client.disconnect();
  }

  getClient(): Redis {
    return this.client;
  }

  // ── 基本操作 ──

  async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds) {
      await this.client.set(key, value, 'EX', ttlSeconds);
    } else {
      await this.client.set(key, value);
    }
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  async delPattern(pattern: string): Promise<void> {
    // 掃描並刪除符合 pattern 的 key（含 prefix）
    const keys = await this.client.keys(`stock-api:${pattern}`);
    if (keys.length > 0) {
      // 刪除時不含 prefix（ioredis 會自動加 prefix）
      const keysWithoutPrefix = keys.map((k) => k.replace('stock-api:', ''));
      await this.client.del(...keysWithoutPrefix);
    }
  }

  // ── Pub/Sub（訂閱 crawler 通知）──

  subscribe(channel: string, handler: (message: string) => void): void {
    // Pub/Sub 需要獨立連線（不能用同一個 client）
    const subscriber = this.client.duplicate();
    subscriber.subscribe(channel, (err) => {
      if (err) this.logger.error(`Subscribe to ${channel} failed`, err);
    });
    subscriber.on('message', (_channel, message) => handler(message));
  }
}
```

---

### Step 2｜CacheInterceptor

```typescript
// src/common/redis/cache.interceptor.ts
import {
  Injectable, NestInterceptor, ExecutionContext,
  CallHandler, Logger,
} from '@nestjs/common';
import { Observable, of } from 'rxjs';
import { tap } from 'rxjs/operators';
import { RedisService } from './redis.service';

// TTL 對照表（秒）
const TTL_MAP: Record<string, number> = {
  '/api/market/overview': 3600,       // 大盤總覽 1 小時
  '/api/market/heatmap': 1800,        // 熱力圖 30 分鐘
  '/api/market/history': 3600,        // 歷史走勢 1 小時
  '/api/stocks': 600,                 // 個股 K 線 10 分鐘
  '/api/institutional': 1800,         // 法人 30 分鐘
  '/api/margin': 1800,                // 融資券 30 分鐘
  '/api/news/latest': 300,            // 最新新聞 5 分鐘
  '/api/news/mops': 600,              // MOPS 10 分鐘
};

function getTTL(path: string): number {
  for (const [prefix, ttl] of Object.entries(TTL_MAP)) {
    if (path.startsWith(prefix)) return ttl;
  }
  return 300; // 預設 5 分鐘
}

@Injectable()
export class HttpCacheInterceptor implements NestInterceptor {
  private readonly logger = new Logger(HttpCacheInterceptor.name);

  constructor(private redis: RedisService) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    const req = context.switchToHttp().getRequest();

    // 只快取 GET 請求
    if (req.method !== 'GET') return next.handle();

    const cacheKey = this.buildKey(req);
    const ttl = getTTL(req.path);

    // 嘗試取得快取
    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        this.logger.debug(`Cache HIT: ${cacheKey}`);
        return of(JSON.parse(cached));
      }
    } catch (err) {
      this.logger.warn(`Cache GET failed for ${cacheKey}`, err);
    }

    // 無快取，執行 handler 並存入快取
    return next.handle().pipe(
      tap(async (response) => {
        try {
          await this.redis.set(cacheKey, JSON.stringify(response), ttl);
          this.logger.debug(`Cache SET: ${cacheKey} (TTL: ${ttl}s)`);
        } catch (err) {
          this.logger.warn(`Cache SET failed for ${cacheKey}`, err);
        }
      }),
    );
  }

  private buildKey(req: { path: string; query: Record<string, string> }): string {
    const query = new URLSearchParams(req.query as Record<string, string>).toString();
    return query ? `${req.path}?${query}` : req.path;
  }
}
```

---

### Step 3｜CrawlerCacheInvalidator（訂閱 crawler 通知清快取）

```typescript
// src/common/redis/crawler-cache-invalidator.service.ts
import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { RedisService } from './redis.service';

interface CrawlerDoneMessage {
  date: string;
  count: number;
  timestamp: number;
}

// crawler 名稱 → 要清除的 cache key pattern
const CRAWLER_CACHE_MAP: Record<string, string[]> = {
  MarketIndexCrawler: ['/api/market/overview*', '/api/market/history*'],
  TWSEDailyQuoteCrawler: ['/api/stocks*', '/api/market/overview*'],
  TPEXDailyQuoteCrawler: ['/api/stocks*'],
  InstitutionalCrawler: ['/api/institutional*', '/api/stocks*'],
  MarginTradingCrawler: ['/api/margin*', '/api/stocks*'],
  SectorCrawler: ['/api/market/heatmap*'],
  MOPSNewsCrawler: ['/api/news*', '/api/stocks*'],
  CnyesNewsCrawler: ['/api/news/latest*'],
};

@Injectable()
export class CrawlerCacheInvalidator implements OnModuleInit {
  private readonly logger = new Logger(CrawlerCacheInvalidator.name);

  constructor(private redis: RedisService) {}

  onModuleInit() {
    // 訂閱所有 crawler 完成通知
    this.redis.subscribe('crawler:done:*', async (raw) => {
      try {
        const msg: CrawlerDoneMessage = JSON.parse(raw);
        this.logger.log(`Crawler done: ${raw}`);
        // 從 channel name 取得 crawler 名稱（由 publisher 放在 message 裡）
        const crawlerName = (msg as unknown as { crawler: string }).crawler;
        const patterns = CRAWLER_CACHE_MAP[crawlerName] ?? [];
        for (const pattern of patterns) {
          await this.redis.delPattern(pattern);
          this.logger.debug(`Cache cleared: ${pattern}`);
        }
      } catch (err) {
        this.logger.warn('Failed to process crawler done message', err);
      }
    });
  }
}
```

---

### Step 4｜RedisModule

```typescript
// src/common/redis/redis.module.ts
import { Global, Module } from '@nestjs/common';
import { RedisService } from './redis.service';
import { HttpCacheInterceptor } from './cache.interceptor';
import { CrawlerCacheInvalidator } from './crawler-cache-invalidator.service';

@Global() // 全域模組，所有模組可直接注入 RedisService
@Module({
  providers: [RedisService, HttpCacheInterceptor, CrawlerCacheInvalidator],
  exports: [RedisService, HttpCacheInterceptor],
})
export class RedisModule {}
```

---

### Step 5｜掛載至 AppModule

```typescript
// src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from '@/common/database/database.module';
import { RedisModule } from '@/common/redis/redis.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    RedisModule,
  ],
})
export class AppModule {}
```

---

### Step 6｜在 Controller 使用快取

```typescript
// 在需要快取的 Controller 加上 Interceptor
import { UseInterceptors } from '@nestjs/common';
import { HttpCacheInterceptor } from '@/common/redis/cache.interceptor';

@Controller('api/market')
@UseInterceptors(HttpCacheInterceptor) // ← 整個 Controller 套用
export class MarketController { ... }

// 或只對特定 route 套用
@Get('overview')
@UseInterceptors(HttpCacheInterceptor)
getOverview() { ... }
```

---

## 驗收檢查

| 項目 | 方式 | 預期結果 |
|------|------|---------|
| Redis 連線 | `pnpm dev` 啟動 | log 顯示 `Redis connected` |
| 快取命中 | 連續呼叫同一 GET API 兩次 | 第二次 log 顯示 `Cache HIT` |
| 快取清除 | 向 Redis publish `crawler:done` | log 顯示 `Cache cleared` |
| 連線斷線重試 | 停止 Redis 後重啟 | 最多重試 3 次後停止，不 crash |
| 型別 | `pnpm type-check` | 無錯誤 |

---

## 注意事項
- `@Global()` 確保 `RedisService` 不需要每個模組重複 import
- Pub/Sub 需要獨立的 Redis 連線（`client.duplicate()`），不能與一般讀寫共用
- `keyPrefix: 'stock-api:'` 讓 Redis 的 key 有命名空間，避免與其他服務衝突
- `delPattern` 使用 `KEYS` 指令，僅適用於資料量小的 key 空間；若 key 數量龐大，改用 `SCAN`
- 快取失敗（Redis 掛掉）不應影響 API 回應，所有快取操作包在 try/catch


---
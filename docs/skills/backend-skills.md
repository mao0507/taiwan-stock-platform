# 台股盤後資料收集站 — 後端 Agent Skill 文件

> 涵蓋後端 A（Stock API）、後端 B（Auth Service）、後端 C（Crawler Service）
> 共 29 個 Agent Skill

---

## 目錄

### 後端 A — Stock API Service（NestJS）
- [A-01 專案初始化](#a-01專案初始化)
- [A-02 資料庫模組](#a-02資料庫模組)
- [A-03 Redis 快取模組](#a-03-redis-快取模組)
- [A-04 基礎設施模組](#a-04基礎設施模組)
- [A-05 Swagger 文件設定](#a-05-swagger-文件設定)
- [A-06 Market 模組](#a-06-market-模組)
- [A-07 Stocks 模組](#a-07-stocks-模組)
- [A-08 Institutional 模組](#a-08-institutional-模組)
- [A-09 Margin 模組](#a-09-margin-模組)
- [A-10 Screener 模組](#a-10-screener-模組)
- [A-11 News 模組](#a-11-news-模組)

### 後端 B — Auth Service（NestJS）
- [B-01 專案初始化](#b-01專案初始化)
- [B-02 資料庫模組](#b-02資料庫模組)
- [B-03 基礎設施模組](#b-03基礎設施模組)
- [B-04 JWT 認證核心](#b-04-jwt-認證核心)
- [B-05 一般認證模組](#b-05一般認證模組)
- [B-06 Google OAuth 模組](#b-06-google-oauth-模組)
- [B-07 使用者模組](#b-07使用者模組)
- [B-08 自選股模組](#b-08自選股模組)

### 後端 C — Crawler Service（Python + uv）
- [C-01 專案初始化](#c-01專案初始化)
- [C-02 資料庫連線層](#c-02資料庫連線層)
- [C-03 爬蟲核心基礎類別](#c-03爬蟲核心基礎類別)
- [C-04 資料處理 Pipeline](#c-04資料處理-pipeline)
- [C-05 新聞輔助工具](#c-05新聞輔助工具)
- [C-06 行情類爬蟲](#c-06行情類爬蟲)
- [C-07 新聞類爬蟲](#c-07新聞類爬蟲)
- [C-08 排程系統](#c-08排程系統)
- [C-09 補爬與回填腳本](#c-09補爬與回填腳本)
- [C-10 監控與日誌](#c-10監控與日誌)

---


---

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

---
name: A-02-stock-api-database-module
description: 建立 Stock API Service 的 DatabaseModule 與所有 TypeORM Entity。當需要連接 TimescaleDB、建立 stocks/daily_quotes/market_index/institutional_trading/margin_trading/sector_performance/news/news_stock_relations entity、設定 connection pool 時使用此 skill。需在 A-01 完成後執行。
---

# A-02｜資料庫模組 + TypeORM Entity

## 角色
後端工程師 A — Stock API Service

## 輸入
- A-01 完成（NestJS 專案骨架）
- stocks DB Schema 設計（TimescaleDB）
- `.env` 中的 `DATABASE_URL`

## 輸出
- `DatabaseModule`（可注入至所有模組）
- 10 個 TypeORM Entity（對應 stocks DB 所有資料表）

---

## 目錄結構

```
src/
├── common/
│   └── database/
│       ├── database.module.ts
│       └── entities/
│           ├── stock.entity.ts
│           ├── daily-quote.entity.ts
│           ├── market-index.entity.ts
│           ├── institutional-trading.entity.ts
│           ├── margin-trading.entity.ts
│           ├── sector-performance.entity.ts
│           ├── news.entity.ts
│           └── news-stock-relation.entity.ts
```

---

## 執行步驟

### Step 1｜建立 DatabaseModule

```typescript
// src/common/database/database.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.get<string>('DATABASE_URL'),
        entities: [__dirname + '/entities/*.entity{.ts,.js}'],
        synchronize: false,           // 禁止自動同步，使用 migration
        logging: ['error', 'warn'],
        extra: {
          max: 20,                    // connection pool 上限
          idleTimeoutMillis: 30000,
          connectionTimeoutMillis: 5000,
        },
        ssl: config.get('NODE_ENV') === 'production'
          ? { rejectUnauthorized: false }
          : false,
      }),
    }),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
```

---

### Step 2｜StockEntity

```typescript
// src/common/database/entities/stock.entity.ts
import {
  Entity, Column, PrimaryColumn,
  CreateDateColumn, UpdateDateColumn,
} from 'typeorm';

export enum Market { TWSE = 'TWSE', TPEX = 'TPEX' }

@Entity('stocks')
export class StockEntity {
  @PrimaryColumn({ type: 'varchar', length: 10 })
  id: string;

  @Column({ type: 'varchar', length: 50 })
  name: string;

  @Column({ type: 'enum', enum: Market })
  market: Market;

  @Column({ type: 'varchar', length: 50, nullable: true })
  sector: string | null;

  @Column({ type: 'date', nullable: true, name: 'listing_date' })
  listingDate: Date | null;

  @Column({ type: 'boolean', default: true, name: 'is_active' })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
```

---

### Step 3｜DailyQuoteEntity

```typescript
// src/common/database/entities/daily-quote.entity.ts
import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity('daily_quotes')
@Index(['stockId', 'date'], { unique: true })
export class DailyQuoteEntity {
  @PrimaryColumn({ type: 'date' })
  date: Date;

  @PrimaryColumn({ type: 'varchar', length: 10, name: 'stock_id' })
  stockId: string;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  open: number;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  high: number;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  low: number;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  close: number;

  @Column({ type: 'bigint' })
  volume: number;

  @Column({ type: 'bigint' })
  value: number;

  @Column({ type: 'numeric', precision: 8, scale: 2, nullable: true })
  change: number | null;

  @Column({ type: 'numeric', precision: 8, scale: 2, name: 'change_pct', nullable: true })
  changePct: number | null;

  @Column({ type: 'int', name: 'transaction_count', nullable: true })
  transactionCount: number | null;
}
```

---

### Step 4｜MarketIndexEntity

```typescript
// src/common/database/entities/market-index.entity.ts
import { Entity, Column, PrimaryColumn } from 'typeorm';

@Entity('market_index')
export class MarketIndexEntity {
  @PrimaryColumn({ type: 'date' })
  date: Date;

  @Column({ type: 'numeric', precision: 12, scale: 2, name: 'taiex_close' })
  taiexClose: number;

  @Column({ type: 'numeric', precision: 10, scale: 2, name: 'taiex_change' })
  taiexChange: number;

  @Column({ type: 'numeric', precision: 8, scale: 2, name: 'taiex_change_pct' })
  taiexChangePct: number;

  @Column({ type: 'bigint', name: 'total_volume' })
  totalVolume: number;

  @Column({ type: 'bigint', name: 'total_value' })
  totalValue: number;

  @Column({ type: 'int', name: 'up_count' })
  upCount: number;

  @Column({ type: 'int', name: 'down_count' })
  downCount: number;

  @Column({ type: 'int', name: 'flat_count' })
  flatCount: number;

  @Column({ type: 'int', name: 'limit_up_count' })
  limitUpCount: number;

  @Column({ type: 'int', name: 'limit_down_count' })
  limitDownCount: number;
}
```

---

### Step 5｜InstitutionalTradingEntity

```typescript
// src/common/database/entities/institutional-trading.entity.ts
import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity('institutional_trading')
@Index(['stockId', 'date'], { unique: true })
export class InstitutionalTradingEntity {
  @PrimaryColumn({ type: 'date' })
  date: Date;

  @PrimaryColumn({ type: 'varchar', length: 10, name: 'stock_id' })
  stockId: string;

  @Column({ type: 'bigint', name: 'foreign_buy' })
  foreignBuy: number;

  @Column({ type: 'bigint', name: 'foreign_sell' })
  foreignSell: number;

  @Column({ type: 'bigint', name: 'foreign_net' })
  foreignNet: number;

  @Column({ type: 'bigint', name: 'trust_buy' })
  trustBuy: number;

  @Column({ type: 'bigint', name: 'trust_sell' })
  trustSell: number;

  @Column({ type: 'bigint', name: 'trust_net' })
  trustNet: number;

  @Column({ type: 'bigint', name: 'dealer_buy' })
  dealerBuy: number;

  @Column({ type: 'bigint', name: 'dealer_sell' })
  dealerSell: number;

  @Column({ type: 'bigint', name: 'dealer_net' })
  dealerNet: number;

  @Column({ type: 'bigint', name: 'total_net' })
  totalNet: number;
}
```

---

### Step 6｜MarginTradingEntity

```typescript
// src/common/database/entities/margin-trading.entity.ts
import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity('margin_trading')
@Index(['stockId', 'date'], { unique: true })
export class MarginTradingEntity {
  @PrimaryColumn({ type: 'date' })
  date: Date;

  @PrimaryColumn({ type: 'varchar', length: 10, name: 'stock_id' })
  stockId: string;

  @Column({ type: 'bigint', name: 'margin_balance' })
  marginBalance: number;

  @Column({ type: 'bigint', name: 'margin_change' })
  marginChange: number;

  @Column({ type: 'bigint', name: 'margin_limit' })
  marginLimit: number;

  @Column({ type: 'bigint', name: 'short_balance' })
  shortBalance: number;

  @Column({ type: 'bigint', name: 'short_change' })
  shortChange: number;

  @Column({ type: 'bigint', name: 'short_limit' })
  shortLimit: number;

  @Column({ type: 'bigint', nullable: true })
  offset: number | null;
}
```

---

### Step 7｜SectorPerformanceEntity

```typescript
// src/common/database/entities/sector-performance.entity.ts
import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity('sector_performance')
@Index(['sectorName', 'date'], { unique: true })
export class SectorPerformanceEntity {
  @PrimaryColumn({ type: 'date' })
  date: Date;

  @PrimaryColumn({ type: 'varchar', length: 50, name: 'sector_name' })
  sectorName: string;

  @Column({ type: 'numeric', precision: 12, scale: 2, name: 'index_value' })
  indexValue: number;

  @Column({ type: 'numeric', precision: 10, scale: 2 })
  change: number;

  @Column({ type: 'numeric', precision: 8, scale: 2, name: 'change_pct' })
  changePct: number;

  @Column({ type: 'bigint', nullable: true })
  volume: number | null;

  @Column({ type: 'bigint', nullable: true })
  value: number | null;
}
```

---

### Step 8｜NewsEntity

```typescript
// src/common/database/entities/news.entity.ts
import {
  Entity, Column, PrimaryGeneratedColumn,
  Index, CreateDateColumn,
} from 'typeorm';

export enum NewsSource { MOPS = 'mops', CNYES = 'cnyes', YAHOO = 'yahoo', MONEYDJ = 'moneydj', TWSE = 'twse' }
export enum NewsCategory { MAJOR = 'major_announcement', MARKET = 'market_news', ANALYST = 'analyst', OFFICIAL = 'official' }

@Entity('news')
export class NewsEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 500 })
  title: string;

  @Column({ type: 'text', nullable: true })
  summary: string | null;

  @Column({ type: 'enum', enum: NewsSource })
  source: NewsSource;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 1000 })
  url: string;

  @Column({ type: 'timestamptz', name: 'published_at' })
  publishedAt: Date;

  @CreateDateColumn({ name: 'crawled_at' })
  crawledAt: Date;

  @Column({ type: 'enum', enum: NewsCategory })
  category: NewsCategory;

  @Column({ type: 'boolean', default: false, name: 'is_mops_permanent' })
  isMopsPermanent: boolean;
}
```

---

### Step 9｜NewsStockRelationEntity

```typescript
// src/common/database/entities/news-stock-relation.entity.ts
import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity('news_stock_relations')
export class NewsStockRelationEntity {
  @PrimaryColumn({ type: 'uuid', name: 'news_id' })
  newsId: string;

  @PrimaryColumn({ type: 'varchar', length: 10, name: 'stock_id' })
  @Index()
  stockId: string;
}
```

---

### Step 10｜掛載至 AppModule

```typescript
// src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from '@/common/database/database.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
  ],
})
export class AppModule {}
```

---

## 驗收檢查

| 項目 | 方式 | 預期結果 |
|------|------|---------|
| DB 連線 | `pnpm dev` 啟動 | 無 connection error |
| Entity 欄位 | 對照 DB Schema | 所有欄位名稱/型別一致 |
| Pool 設定 | 查看 log | max 20 連線 |
| 型別 | `pnpm type-check` | 無錯誤 |

---

## 注意事項
- `synchronize: false` 必須設定，Schema 由 `init.sql` 管理，不可讓 TypeORM 自動建表
- 所有欄位使用 `camelCase` 屬性名，透過 `name` 對應 DB 的 `snake_case` 欄位
- `bigint` 在 TypeScript 對應 `number`（JavaScript number 範圍足夠台股資料量）
- Entity 建立完成後由 A-06 ~ A-11 各模組用 `TypeOrmModule.forFeature([Entity])` 引入


---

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

---
name: A-06-stock-api-market-module
description: 建立 Stock API Service 的 Market 模組，提供大盤總覽、類股熱力圖、歷史走勢共 3 支 API。當需要實作 GET /api/market/overview、GET /api/market/heatmap、GET /api/market/history 時使用此 skill。需在 A-02、A-03、A-05 完成後執行。
---

# A-06｜Market 模組

## 角色
後端工程師 A — Stock API Service

## 輸入
- A-02 完成（DatabaseModule + Entity）
- A-03 完成（RedisModule）
- A-05 完成（Swagger 設定）

## 輸出
- `GET /api/market/overview` — 大盤總覽
- `GET /api/market/heatmap` — 類股熱力圖
- `GET /api/market/history` — 大盤歷史走勢

---

## 目錄結構

```
src/
└── market/
    ├── market.module.ts
    ├── market.controller.ts
    ├── market.service.ts
    └── dto/
        ├── market-overview-response.dto.ts
        ├── heatmap-response.dto.ts
        └── market-history.dto.ts
```

---

## 執行步驟

### Step 1｜Response DTO

```typescript
// src/market/dto/market-overview-response.dto.ts
import { ApiProperty } from '@nestjs/swagger';

export class MarketOverviewResponseDto {
  @ApiProperty({ example: '2025-01-01', description: '交易日期' })
  date: string;

  @ApiProperty({ example: 21845.32, description: '加權指數收盤' })
  taiexClose: number;

  @ApiProperty({ example: 125.30, description: '漲跌點數' })
  taiexChange: number;

  @ApiProperty({ example: 0.58, description: '漲跌幅（%）' })
  taiexChangePct: number;

  @ApiProperty({ example: 384200000000, description: '總成交值（元）' })
  totalValue: number;

  @ApiProperty({ example: 45000000, description: '總成交量（股）' })
  totalVolume: number;

  @ApiProperty({ example: 583, description: '上漲家數' })
  upCount: number;

  @ApiProperty({ example: 312, description: '下跌家數' })
  downCount: number;

  @ApiProperty({ example: 85, description: '平盤家數' })
  flatCount: number;

  @ApiProperty({ example: 18, description: '漲停家數' })
  limitUpCount: number;

  @ApiProperty({ example: 3, description: '跌停家數' })
  limitDownCount: number;
}
```

```typescript
// src/market/dto/heatmap-response.dto.ts
import { ApiProperty } from '@nestjs/swagger';

export class HeatmapItemDto {
  @ApiProperty({ example: '半導體', description: '類股名稱' })
  sectorName: string;

  @ApiProperty({ example: 2.35, description: '漲跌幅（%）' })
  changePct: number;

  @ApiProperty({ example: 38420000000, description: '成交值（元）' })
  value: number;

  @ApiProperty({ example: 12450000, description: '成交量（股）' })
  volume: number;
}

export class HeatmapResponseDto {
  @ApiProperty({ example: '2025-01-01' })
  date: string;

  @ApiProperty({ type: [HeatmapItemDto] })
  sectors: HeatmapItemDto[];
}
```

```typescript
// src/market/dto/market-history.dto.ts
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsIn, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class MarketHistoryQueryDto {
  @ApiPropertyOptional({ example: '2025-01-01', description: '起始日期' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ example: '2025-12-31', description: '結束日期' })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional({ enum: ['daily', 'weekly', 'monthly'], default: 'daily' })
  @IsOptional()
  @IsIn(['daily', 'weekly', 'monthly'])
  interval?: 'daily' | 'weekly' | 'monthly' = 'daily';

  @ApiPropertyOptional({ example: 60, description: '回傳筆數（daily 最多 365）' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  limit?: number = 60;
}

export class MarketHistoryItemDto {
  @ApiProperty({ example: '2025-01-01' })
  date: string;

  @ApiProperty({ example: 21845.32 })
  close: number;

  @ApiProperty({ example: 125.30 })
  change: number;

  @ApiProperty({ example: 0.58 })
  changePct: number;

  @ApiProperty({ example: 384200000000 })
  totalValue: number;
}
```

---

### Step 2｜MarketService

```typescript
// src/market/market.service.ts
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MarketIndexEntity } from '@/common/database/entities/market-index.entity';
import { SectorPerformanceEntity } from '@/common/database/entities/sector-performance.entity';
import { MarketHistoryQueryDto } from './dto/market-history.dto';

@Injectable()
export class MarketService {
  constructor(
    @InjectRepository(MarketIndexEntity)
    private marketIndexRepo: Repository<MarketIndexEntity>,

    @InjectRepository(SectorPerformanceEntity)
    private sectorRepo: Repository<SectorPerformanceEntity>,
  ) {}

  // ── 大盤總覽 ──
  async getOverview() {
    const latest = await this.marketIndexRepo.findOne({
      order: { date: 'DESC' },
    });
    if (!latest) return null;

    return {
      date: latest.date,
      taiexClose: Number(latest.taiexClose),
      taiexChange: Number(latest.taiexChange),
      taiexChangePct: Number(latest.taiexChangePct),
      totalValue: Number(latest.totalValue),
      totalVolume: Number(latest.totalVolume),
      upCount: latest.upCount,
      downCount: latest.downCount,
      flatCount: latest.flatCount,
      limitUpCount: latest.limitUpCount,
      limitDownCount: latest.limitDownCount,
    };
  }

  // ── 類股熱力圖 ──
  async getHeatmap() {
    // 取最新交易日
    const latestDate = await this.marketIndexRepo
      .createQueryBuilder('m')
      .select('MAX(m.date)', 'date')
      .getRawOne<{ date: string }>();

    if (!latestDate?.date) return { date: null, sectors: [] };

    const sectors = await this.sectorRepo.find({
      where: { date: new Date(latestDate.date) },
      order: { value: 'DESC' },
    });

    return {
      date: latestDate.date,
      sectors: sectors.map((s) => ({
        sectorName: s.sectorName,
        changePct: Number(s.changePct),
        value: Number(s.value),
        volume: Number(s.volume),
      })),
    };
  }

  // ── 大盤歷史走勢 ──
  async getHistory(query: MarketHistoryQueryDto) {
    const qb = this.marketIndexRepo
      .createQueryBuilder('m')
      .orderBy('m.date', 'DESC')
      .limit(query.limit ?? 60);

    if (query.from) qb.andWhere('m.date >= :from', { from: query.from });
    if (query.to) qb.andWhere('m.date <= :to', { to: query.to });

    const rows = await qb.getMany();

    if (query.interval === 'weekly') return this.aggregateWeekly(rows);
    if (query.interval === 'monthly') return this.aggregateMonthly(rows);

    return rows.reverse().map((r) => ({
      date: r.date,
      close: Number(r.taiexClose),
      change: Number(r.taiexChange),
      changePct: Number(r.taiexChangePct),
      totalValue: Number(r.totalValue),
    }));
  }

  // ── 週/月聚合輔助 ──
  private aggregateWeekly(rows: MarketIndexEntity[]) {
    return this.aggregate(rows, (d) => {
      const date = new Date(d);
      const day = date.getDay();
      const diff = date.getDate() - day + (day === 0 ? -6 : 1);
      return new Date(date.setDate(diff)).toISOString().split('T')[0];
    });
  }

  private aggregateMonthly(rows: MarketIndexEntity[]) {
    return this.aggregate(rows, (d) => {
      const date = new Date(d);
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    });
  }

  private aggregate(rows: MarketIndexEntity[], keyFn: (date: string) => string) {
    const groups = new Map<string, MarketIndexEntity[]>();
    for (const row of rows) {
      const key = keyFn(String(row.date));
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(row);
    }
    return Array.from(groups.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, group]) => {
        const last = group[group.length - 1];
        const first = group[0];
        return {
          date: String(last.date),
          close: Number(last.taiexClose),
          change: Number(last.taiexClose) - Number(first.taiexClose),
          changePct: ((Number(last.taiexClose) - Number(first.taiexClose)) / Number(first.taiexClose)) * 100,
          totalValue: group.reduce((s, r) => s + Number(r.totalValue), 0),
        };
      });
  }
}
```

---

### Step 3｜MarketController

```typescript
// src/market/market.controller.ts
import { Controller, Get, Query, UseInterceptors, NotFoundException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { MarketService } from './market.service';
import { HttpCacheInterceptor } from '@/common/redis/cache.interceptor';
import { MarketOverviewResponseDto } from './dto/market-overview-response.dto';
import { HeatmapResponseDto } from './dto/heatmap-response.dto';
import { MarketHistoryQueryDto, MarketHistoryItemDto } from './dto/market-history.dto';

@ApiTags('大盤')
@Controller('api/market')
@UseInterceptors(HttpCacheInterceptor)
export class MarketController {
  constructor(private readonly marketService: MarketService) {}

  @Get('overview')
  @ApiOperation({ summary: '大盤總覽', description: '最新加權指數、漲跌家數、成交值。每日 14:35 更新。' })
  @ApiResponse({ status: 200, type: MarketOverviewResponseDto })
  async getOverview() {
    const data = await this.marketService.getOverview();
    if (!data) throw new NotFoundException('目前無大盤資料');
    return data;
  }

  @Get('heatmap')
  @ApiOperation({ summary: '類股熱力圖', description: '各類股漲跌幅與成交值，供前端熱力圖使用。' })
  @ApiResponse({ status: 200, type: HeatmapResponseDto })
  async getHeatmap() {
    return this.marketService.getHeatmap();
  }

  @Get('history')
  @ApiOperation({ summary: '大盤歷史走勢', description: '加權指數歷史資料，支援日/週/月聚合。' })
  @ApiResponse({ status: 200, type: [MarketHistoryItemDto] })
  async getHistory(@Query() query: MarketHistoryQueryDto) {
    return this.marketService.getHistory(query);
  }
}
```

---

### Step 4｜MarketModule

```typescript
// src/market/market.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MarketController } from './market.controller';
import { MarketService } from './market.service';
import { MarketIndexEntity } from '@/common/database/entities/market-index.entity';
import { SectorPerformanceEntity } from '@/common/database/entities/sector-performance.entity';

@Module({
  imports: [TypeOrmModule.forFeature([MarketIndexEntity, SectorPerformanceEntity])],
  controllers: [MarketController],
  providers: [MarketService],
})
export class MarketModule {}
```

---

### Step 5｜掛載至 AppModule

```typescript
// src/app.module.ts（新增 MarketModule）
import { MarketModule } from '@/market/market.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    RedisModule,
    MarketModule,   // ← 新增
  ],
  controllers: [HealthController],
})
export class AppModule {}
```

---

## 驗收檢查

| API | 測試方式 | 預期結果 |
|-----|---------|---------|
| `GET /api/market/overview` | curl | 回傳指數、漲跌家數等欄位 |
| `GET /api/market/heatmap` | curl | 回傳 sectors 陣列 |
| `GET /api/market/history?interval=daily&limit=30` | curl | 回傳 30 筆日資料 |
| `GET /api/market/history?interval=monthly` | curl | 回傳月聚合資料 |
| 快取命中 | 連續呼叫兩次 | 第二次來自 Redis |
| Swagger | `/api/docs` 大盤 Tag | 3 支 API 文件完整 |

---

## 注意事項
- `Number()` 轉換必要，因為 TypeORM 從 `numeric` 欄位取出的值為 `string`
- 歷史走勢限制最大 365 筆（daily），避免單次回傳過多資料
- 週/月聚合以「最後一個交易日」作為代表日期
- 快取由 `HttpCacheInterceptor` 依路徑前綴自動套用（`/api/market/*` → 30～60 分鐘）


---

---
name: A-07-stock-api-stocks-module
description: 建立 Stock API Service 的 Stocks 模組，提供股票搜尋、個股基本資料、K線、法人、融資券、新聞共 6 支 API。當需要實作 GET /api/stocks/search、GET /api/stocks/:id、GET /api/stocks/:id/quote 等路由時使用此 skill。需在 A-02、A-03、A-05 完成後執行。
---

# A-07｜Stocks 模組

## 角色
後端工程師 A — Stock API Service

## 輸入
- A-02 完成（DatabaseModule + Entity）
- A-03 完成（RedisModule）
- A-05 完成（Swagger 設定）

## 輸出
- `GET /api/stocks/search` — 股票搜尋
- `GET /api/stocks/:id` — 個股基本資料
- `GET /api/stocks/:id/quote` — K 線資料
- `GET /api/stocks/:id/institutional` — 三大法人
- `GET /api/stocks/:id/margin` — 融資融券
- `GET /api/stocks/:id/news` — 個股新聞

---

## 目錄結構

```
src/
└── stocks/
    ├── stocks.module.ts
    ├── stocks.controller.ts
    ├── stocks.service.ts
    └── dto/
        ├── stock-search.dto.ts
        ├── stock-detail.dto.ts
        ├── quote.dto.ts
        ├── institutional.dto.ts
        ├── margin.dto.ts
        └── stock-news.dto.ts
```

---

## 執行步驟

### Step 1｜Query / Response DTO

```typescript
// src/stocks/dto/stock-search.dto.ts
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsIn, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class StockSearchQueryDto {
  @ApiPropertyOptional({ example: '台積', description: '股票代號或名稱（至少 1 字）' })
  @IsString()
  q: string;

  @ApiPropertyOptional({ enum: ['TWSE', 'TPEX', 'ALL'], default: 'ALL' })
  @IsOptional()
  @IsIn(['TWSE', 'TPEX', 'ALL'])
  market?: string = 'ALL';

  @ApiPropertyOptional({ example: 10, default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit?: number = 10;
}

export class StockSearchItemDto {
  @ApiPropertyOptional({ example: '2330' })
  id: string;
  @ApiPropertyOptional({ example: 'Taiwan Semiconductor' })
  name: string;
  @ApiPropertyOptional({ example: 'TWSE' })
  market: string;
  @ApiPropertyOptional({ example: '半導體' })
  sector: string | null;
}
```

```typescript
// src/stocks/dto/quote.dto.ts
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsDateString, IsIn, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class QuoteQueryDto {
  @ApiPropertyOptional({ enum: ['daily', 'weekly', 'monthly'], default: 'daily' })
  @IsOptional()
  @IsIn(['daily', 'weekly', 'monthly'])
  interval?: 'daily' | 'weekly' | 'monthly' = 'daily';

  @ApiPropertyOptional({ example: '2025-01-01' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ example: '2025-12-31' })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional({ default: 60, description: 'daily 最多 500' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number = 60;
}

export class QuoteItemDto {
  @ApiProperty({ example: '2025-01-01' })
  date: string;
  @ApiProperty({ example: 932.0 })
  open: number;
  @ApiProperty({ example: 955.0 })
  high: number;
  @ApiProperty({ example: 928.0 })
  low: number;
  @ApiProperty({ example: 950.0 })
  close: number;
  @ApiProperty({ example: 45213 })
  volume: number;
  @ApiPropertyOptional({ example: 2.35 })
  changePct: number | null;
}
```

```typescript
// src/stocks/dto/institutional.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class InstitutionalQueryDto {
  @ApiProperty({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(60)
  days?: number = 20;
}

export class InstitutionalItemDto {
  @ApiProperty({ example: '2025-01-01' })
  date: string;
  @ApiProperty({ example: 42300000000 })
  foreignNet: number;
  @ApiProperty({ example: 8100000000 })
  trustNet: number;
  @ApiProperty({ example: -12500000000 })
  dealerNet: number;
  @ApiProperty({ example: 37900000000 })
  totalNet: number;
}
```

```typescript
// src/stocks/dto/margin.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class MarginQueryDto {
  @ApiProperty({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(60)
  days?: number = 20;
}

export class MarginItemDto {
  @ApiProperty({ example: '2025-01-01' })
  date: string;
  @ApiProperty({ example: 250000 })
  marginBalance: number;
  @ApiProperty({ example: 5000 })
  marginChange: number;
  @ApiProperty({ example: 30000 })
  shortBalance: number;
  @ApiProperty({ example: -2000 })
  shortChange: number;
  @ApiProperty({ example: 12.0, description: '券資比（%）' })
  ratio: number | null;
}
```

---

### Step 2｜StocksService

```typescript
// src/stocks/stocks.service.ts
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { StockEntity } from '@/common/database/entities/stock.entity';
import { DailyQuoteEntity } from '@/common/database/entities/daily-quote.entity';
import { InstitutionalTradingEntity } from '@/common/database/entities/institutional-trading.entity';
import { MarginTradingEntity } from '@/common/database/entities/margin-trading.entity';
import { NewsEntity } from '@/common/database/entities/news.entity';
import { NewsStockRelationEntity } from '@/common/database/entities/news-stock-relation.entity';

@Injectable()
export class StocksService {
  constructor(
    @InjectRepository(StockEntity) private stockRepo: Repository<StockEntity>,
    @InjectRepository(DailyQuoteEntity) private quoteRepo: Repository<DailyQuoteEntity>,
    @InjectRepository(InstitutionalTradingEntity) private instRepo: Repository<InstitutionalTradingEntity>,
    @InjectRepository(MarginTradingEntity) private marginRepo: Repository<MarginTradingEntity>,
    @InjectRepository(NewsEntity) private newsRepo: Repository<NewsEntity>,
    @InjectRepository(NewsStockRelationEntity) private newsRelRepo: Repository<NewsStockRelationEntity>,
  ) {}

  // ── 搜尋 ──
  async search(q: string, market: string, limit: number) {
    const qb = this.stockRepo
      .createQueryBuilder('s')
      .where('s.isActive = true')
      .limit(limit);

    if (market !== 'ALL') qb.andWhere('s.market = :market', { market });

    // 代號前綴優先，再比對名稱
    qb.andWhere('(s.id ILIKE :prefix OR s.name ILIKE :like)', {
      prefix: `${q}%`,
      like: `%${q}%`,
    });
    qb.orderBy(`CASE WHEN s.id ILIKE :prefix THEN 0 ELSE 1 END`, 'ASC')
      .addOrderBy('s.id', 'ASC');

    return qb.getMany();
  }

  // ── 個股基本資料 ──
  async findOne(id: string) {
    const stock = await this.stockRepo.findOne({ where: { id, isActive: true } });
    if (!stock) throw new NotFoundException(`找不到股票代號 ${id}`);

    // 取最新報價
    const latest = await this.quoteRepo.findOne({
      where: { stockId: id },
      order: { date: 'DESC' },
    });

    return { ...stock, latestQuote: latest ?? null };
  }

  // ── K 線資料 ──
  async getQuote(id: string, query: { interval?: string; from?: string; to?: string; limit?: number }) {
    await this.findOne(id); // 確認股票存在

    const qb = this.quoteRepo
      .createQueryBuilder('q')
      .where('q.stockId = :id', { id })
      .orderBy('q.date', 'DESC')
      .limit(query.limit ?? 60);

    if (query.from) qb.andWhere('q.date >= :from', { from: query.from });
    if (query.to) qb.andWhere('q.date <= :to', { to: query.to });

    const rows = await qb.getMany();
    const sorted = rows.reverse();

    if (query.interval === 'weekly') return this.aggregateQuoteWeekly(sorted);
    if (query.interval === 'monthly') return this.aggregateQuoteMonthly(sorted);

    return sorted.map((r) => ({
      date: String(r.date),
      open: Number(r.open),
      high: Number(r.high),
      low: Number(r.low),
      close: Number(r.close),
      volume: Number(r.volume),
      changePct: r.changePct != null ? Number(r.changePct) : null,
    }));
  }

  // ── 三大法人 ──
  async getInstitutional(id: string, days: number) {
    await this.findOne(id);
    const rows = await this.instRepo.find({
      where: { stockId: id },
      order: { date: 'DESC' },
      take: days,
    });
    return rows.reverse().map((r) => ({
      date: String(r.date),
      foreignNet: Number(r.foreignNet),
      trustNet: Number(r.trustNet),
      dealerNet: Number(r.dealerNet),
      totalNet: Number(r.totalNet),
    }));
  }

  // ── 融資融券 ──
  async getMargin(id: string, days: number) {
    await this.findOne(id);
    const rows = await this.marginRepo.find({
      where: { stockId: id },
      order: { date: 'DESC' },
      take: days,
    });
    return rows.reverse().map((r) => ({
      date: String(r.date),
      marginBalance: Number(r.marginBalance),
      marginChange: Number(r.marginChange),
      shortBalance: Number(r.shortBalance),
      shortChange: Number(r.shortChange),
      ratio: r.marginBalance > 0
        ? Math.round((Number(r.shortBalance) / Number(r.marginBalance)) * 10000) / 100
        : null,
    }));
  }

  // ── 個股新聞 ──
  async getNews(id: string, page: number, limit: number, source?: string, category?: string) {
    await this.findOne(id);

    const qb = this.newsRepo
      .createQueryBuilder('n')
      .innerJoin(NewsStockRelationEntity, 'r', 'r.newsId = n.id AND r.stockId = :id', { id })
      .orderBy('n.publishedAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (source) qb.andWhere('n.source = :source', { source });
    if (category) qb.andWhere('n.category = :category', { category });

    const [items, total] = await qb.getManyAndCount();

    return {
      items: items.map((n) => ({
        id: n.id, title: n.title, summary: n.summary,
        source: n.source, url: n.url,
        publishedAt: n.publishedAt, category: n.category,
      })),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // ── 週/月聚合輔助 ──
  private aggregateQuoteWeekly(rows: DailyQuoteEntity[]) {
    return this.aggregateQuote(rows, (d) => {
      const date = new Date(d);
      const day = date.getDay();
      const diff = date.getDate() - day + (day === 0 ? -6 : 1);
      return new Date(date.setDate(diff)).toISOString().split('T')[0];
    });
  }

  private aggregateQuoteMonthly(rows: DailyQuoteEntity[]) {
    return this.aggregateQuote(rows, (d) => {
      const date = new Date(d);
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    });
  }

  private aggregateQuote(rows: DailyQuoteEntity[], keyFn: (date: string) => string) {
    const groups = new Map<string, DailyQuoteEntity[]>();
    for (const row of rows) {
      const key = keyFn(String(row.date));
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(row);
    }
    return Array.from(groups.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, g]) => ({
        date: String(g[g.length - 1].date),
        open: Number(g[0].open),
        high: Math.max(...g.map((r) => Number(r.high))),
        low: Math.min(...g.map((r) => Number(r.low))),
        close: Number(g[g.length - 1].close),
        volume: g.reduce((s, r) => s + Number(r.volume), 0),
        changePct: null,
      }));
  }
}
```

---

### Step 3｜StocksController

```typescript
// src/stocks/stocks.controller.ts
import { Controller, Get, Param, Query, UseInterceptors } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery } from '@nestjs/swagger';
import { StocksService } from './stocks.service';
import { HttpCacheInterceptor } from '@/common/redis/cache.interceptor';
import { StockSearchQueryDto, StockSearchItemDto } from './dto/stock-search.dto';
import { QuoteQueryDto, QuoteItemDto } from './dto/quote.dto';
import { InstitutionalQueryDto, InstitutionalItemDto } from './dto/institutional.dto';
import { MarginQueryDto, MarginItemDto } from './dto/margin.dto';

@ApiTags('個股')
@Controller('api/stocks')
@UseInterceptors(HttpCacheInterceptor)
export class StocksController {
  constructor(private readonly stocksService: StocksService) {}

  @Get('search')
  @ApiOperation({ summary: '股票搜尋', description: '依代號前綴或名稱模糊搜尋' })
  @ApiResponse({ status: 200, type: [StockSearchItemDto] })
  search(@Query() query: StockSearchQueryDto) {
    return this.stocksService.search(query.q, query.market ?? 'ALL', query.limit ?? 10);
  }

  @Get(':id')
  @ApiParam({ name: 'id', example: '2330', description: '股票代號' })
  @ApiOperation({ summary: '個股基本資料' })
  @ApiResponse({ status: 200, description: '個股基本資料含最新報價' })
  @ApiResponse({ status: 404, description: '找不到股票' })
  findOne(@Param('id') id: string) {
    return this.stocksService.findOne(id);
  }

  @Get(':id/quote')
  @ApiParam({ name: 'id', example: '2330' })
  @ApiOperation({ summary: '個股 K 線資料', description: 'TradingView 相容格式，支援日/週/月' })
  @ApiResponse({ status: 200, type: [QuoteItemDto] })
  getQuote(@Param('id') id: string, @Query() query: QuoteQueryDto) {
    return this.stocksService.getQuote(id, query);
  }

  @Get(':id/institutional')
  @ApiParam({ name: 'id', example: '2330' })
  @ApiOperation({ summary: '個股三大法人', description: '近 N 日三大法人買賣超' })
  @ApiResponse({ status: 200, type: [InstitutionalItemDto] })
  getInstitutional(@Param('id') id: string, @Query() query: InstitutionalQueryDto) {
    return this.stocksService.getInstitutional(id, query.days ?? 20);
  }

  @Get(':id/margin')
  @ApiParam({ name: 'id', example: '2330' })
  @ApiOperation({ summary: '個股融資融券', description: '近 N 日融資融券餘額與增減' })
  @ApiResponse({ status: 200, type: [MarginItemDto] })
  getMargin(@Param('id') id: string, @Query() query: MarginQueryDto) {
    return this.stocksService.getMargin(id, query.days ?? 20);
  }

  @Get(':id/news')
  @ApiParam({ name: 'id', example: '2330' })
  @ApiOperation({ summary: '個股相關新聞' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiQuery({ name: 'source', required: false, enum: ['mops', 'cnyes', 'yahoo', 'moneydj', 'twse'] })
  @ApiQuery({ name: 'category', required: false, enum: ['major_announcement', 'market_news', 'analyst', 'official'] })
  @ApiResponse({ status: 200, description: '分頁新聞列表' })
  getNews(
    @Param('id') id: string,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
    @Query('source') source?: string,
    @Query('category') category?: string,
  ) {
    return this.stocksService.getNews(id, +page, Math.min(+limit, 50), source, category);
  }
}
```

---

### Step 4｜StocksModule

```typescript
// src/stocks/stocks.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StocksController } from './stocks.controller';
import { StocksService } from './stocks.service';
import { StockEntity } from '@/common/database/entities/stock.entity';
import { DailyQuoteEntity } from '@/common/database/entities/daily-quote.entity';
import { InstitutionalTradingEntity } from '@/common/database/entities/institutional-trading.entity';
import { MarginTradingEntity } from '@/common/database/entities/margin-trading.entity';
import { NewsEntity } from '@/common/database/entities/news.entity';
import { NewsStockRelationEntity } from '@/common/database/entities/news-stock-relation.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      StockEntity, DailyQuoteEntity,
      InstitutionalTradingEntity, MarginTradingEntity,
      NewsEntity, NewsStockRelationEntity,
    ]),
  ],
  controllers: [StocksController],
  providers: [StocksService],
  exports: [StocksService],
})
export class StocksModule {}
```

---

## 驗收檢查

| API | 測試案例 | 預期結果 |
|-----|---------|---------|
| `GET /api/stocks/search?q=台積` | 搜尋台積 | 回傳含 2330 的列表 |
| `GET /api/stocks/2330` | 存在股票 | 含基本資料 + 最新報價 |
| `GET /api/stocks/9999` | 不存在 | 404 + 統一錯誤格式 |
| `GET /api/stocks/2330/quote?interval=monthly` | 月 K | 回傳月聚合資料 |
| `GET /api/stocks/2330/institutional?days=5` | 法人 5 日 | 回傳 5 筆 |
| `GET /api/stocks/2330/margin` | 融資券 | 含 ratio 欄位 |
| `GET /api/stocks/2330/news?page=1&limit=5` | 新聞分頁 | 含 meta.total |

---

## 注意事項
- `search` 路由必須在 `:id` 路由**之前**定義，否則 `search` 字串會被 NestJS 當作 id 參數
- K 線週/月聚合：open 取第一天、high/low 取極值、close 取最後一天、volume 加總
- 券資比計算：`short_balance / margin_balance * 100`，margin 為 0 時回傳 null 避免除以零
- 個股新聞透過 `news_stock_relations` JOIN 查詢，index 在 stock_id 欄位


---

---
name: A-08-stock-api-institutional-module
description: 建立 Stock API Service 的 Institutional 模組，提供法人買賣超排行與連買連賣篩選共 2 支 API。當需要實作 GET /api/institutional/ranking、GET /api/institutional/continuous 時使用此 skill。需在 A-02、A-03、A-05 完成後執行。
---

# A-08｜Institutional 模組

## 角色
後端工程師 A — Stock API Service

## 輸入
- A-02 完成（DatabaseModule + Entity）
- A-03 完成（RedisModule）
- A-05 完成（Swagger 設定）

## 輸出
- `GET /api/institutional/ranking` — 法人買賣超排行
- `GET /api/institutional/continuous` — 連買/連賣 N 日篩選

---

## 目錄結構

```
src/
└── institutional/
    ├── institutional.module.ts
    ├── institutional.controller.ts
    ├── institutional.service.ts
    └── dto/
        ├── ranking.dto.ts
        └── continuous.dto.ts
```

---

## 執行步驟

### Step 1｜DTO

```typescript
// src/institutional/dto/ranking.dto.ts
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsIn, IsDateString, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class InstitutionalRankingQueryDto {
  @ApiPropertyOptional({ example: '2025-01-01', description: '查詢日期，預設最新交易日' })
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional({ enum: ['TWSE', 'TPEX', 'ALL'], default: 'ALL' })
  @IsOptional()
  @IsIn(['TWSE', 'TPEX', 'ALL'])
  market?: string = 'ALL';

  @ApiPropertyOptional({ enum: ['foreign', 'trust', 'dealer', 'total'], default: 'total' })
  @IsOptional()
  @IsIn(['foreign', 'trust', 'dealer', 'total'])
  type?: string = 'total';

  @ApiPropertyOptional({ enum: ['buy', 'sell'], default: 'buy', description: '買超或賣超排行' })
  @IsOptional()
  @IsIn(['buy', 'sell'])
  order?: string = 'buy';

  @ApiPropertyOptional({ example: 20, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export class InstitutionalRankingItemDto {
  @ApiProperty({ example: '2330' })
  stockId: string;

  @ApiProperty({ example: '台積電' })
  stockName: string;

  @ApiProperty({ example: 'TWSE' })
  market: string;

  @ApiProperty({ example: 42300000000, description: '買超金額（元）' })
  buyAmount: number;

  @ApiProperty({ example: 8100000000, description: '賣超金額（元）' })
  sellAmount: number;

  @ApiProperty({ example: 34200000000, description: '淨買超（元），負數為淨賣超' })
  netAmount: number;
}
```

```typescript
// src/institutional/dto/continuous.dto.ts
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsIn, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class ContinuousQueryDto {
  @ApiPropertyOptional({ example: 3, default: 3, description: '連買/連賣天數（至少 2 天）' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2)
  @Max(20)
  days?: number = 3;

  @ApiPropertyOptional({ enum: ['buy', 'sell'], default: 'buy' })
  @IsOptional()
  @IsIn(['buy', 'sell'])
  direction?: string = 'buy';

  @ApiPropertyOptional({ enum: ['foreign', 'trust', 'dealer', 'total'], default: 'total' })
  @IsOptional()
  @IsIn(['foreign', 'trust', 'dealer', 'total'])
  type?: string = 'total';

  @ApiPropertyOptional({ enum: ['TWSE', 'TPEX', 'ALL'], default: 'ALL' })
  @IsOptional()
  @IsIn(['TWSE', 'TPEX', 'ALL'])
  market?: string = 'ALL';
}

export class ContinuousItemDto {
  @ApiProperty({ example: '2330' })
  stockId: string;

  @ApiProperty({ example: '台積電' })
  stockName: string;

  @ApiProperty({ example: 5, description: '連買/連賣實際天數' })
  continuousDays: number;

  @ApiProperty({ example: 37900000000, description: '期間累計淨買超（元）' })
  totalNet: number;

  @ApiProperty({ example: 950.0, description: '最新收盤價' })
  latestClose: number;
}
```

---

### Step 2｜InstitutionalService

```typescript
// src/institutional/institutional.service.ts
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InstitutionalTradingEntity } from '@/common/database/entities/institutional-trading.entity';
import { StockEntity } from '@/common/database/entities/stock.entity';
import { DailyQuoteEntity } from '@/common/database/entities/daily-quote.entity';

type InstType = 'foreign' | 'trust' | 'dealer' | 'total';

@Injectable()
export class InstitutionalService {
  constructor(
    @InjectRepository(InstitutionalTradingEntity)
    private instRepo: Repository<InstitutionalTradingEntity>,

    @InjectRepository(StockEntity)
    private stockRepo: Repository<StockEntity>,

    @InjectRepository(DailyQuoteEntity)
    private quoteRepo: Repository<DailyQuoteEntity>,
  ) {}

  // ── 法人排行 ──
  async getRanking(
    date: string | undefined,
    market: string,
    type: string,
    order: string,
    limit: number,
  ) {
    // 取最新交易日（若未指定）
    const targetDate = date ?? await this.getLatestDate();
    if (!targetDate) return [];

    const netField = this.getNetField(type as InstType);
    const orderDir = order === 'buy' ? 'DESC' : 'ASC';

    const qb = this.instRepo
      .createQueryBuilder('i')
      .innerJoin(StockEntity, 's', 's.id = i.stockId AND s.isActive = true')
      .select([
        'i.stockId AS "stockId"',
        's.name AS "stockName"',
        's.market AS "market"',
        `i.${this.getBuyField(type as InstType)} AS "buyAmount"`,
        `i.${this.getSellField(type as InstType)} AS "sellAmount"`,
        `i.${netField} AS "netAmount"`,
      ])
      .where('i.date = :date', { date: targetDate })
      .orderBy(`i.${netField}`, orderDir)
      .limit(limit);

    if (market !== 'ALL') {
      qb.andWhere('s.market = :market', { market });
    }

    const rows = await qb.getRawMany<{
      stockId: string; stockName: string; market: string;
      buyAmount: string; sellAmount: string; netAmount: string;
    }>();

    return rows.map((r) => ({
      stockId: r.stockId,
      stockName: r.stockName,
      market: r.market,
      buyAmount: Number(r.buyAmount),
      sellAmount: Number(r.sellAmount),
      netAmount: Number(r.netAmount),
    }));
  }

  // ── 連買/連賣篩選 ──
  async getContinuous(days: number, direction: string, type: string, market: string) {
    const netField = this.getNetField(type as InstType);

    // 取最近 N 日的交易日清單
    const latestDates = await this.instRepo
      .createQueryBuilder('i')
      .select('DISTINCT i.date', 'date')
      .orderBy('i.date', 'DESC')
      .limit(days)
      .getRawMany<{ date: string }>();

    if (latestDates.length < days) return [];

    const dateList = latestDates.map((d) => d.date);

    // 查詢每支股票在這 N 天的法人資料
    const qb = this.instRepo
      .createQueryBuilder('i')
      .innerJoin(StockEntity, 's', 's.id = i.stockId AND s.isActive = true')
      .select([
        'i.stockId AS "stockId"',
        's.name AS "stockName"',
        `i.date AS "date"`,
        `i.${netField} AS "net"`,
      ])
      .where('i.date IN (:...dates)', { dates: dateList });

    if (market !== 'ALL') qb.andWhere('s.market = :market', { market });

    const rows = await qb.getRawMany<{
      stockId: string; stockName: string; date: string; net: string;
    }>();

    // 按股票分組，判斷是否連續 N 日同向
    const grouped = new Map<string, { name: string; nets: number[] }>();
    for (const r of rows) {
      if (!grouped.has(r.stockId)) {
        grouped.set(r.stockId, { name: r.stockName, nets: [] });
      }
      grouped.get(r.stockId)!.nets.push(Number(r.net));
    }

    const result: {
      stockId: string; stockName: string;
      continuousDays: number; totalNet: number; latestClose: number;
    }[] = [];

    for (const [stockId, { name, nets }] of grouped.entries()) {
      if (nets.length < days) continue;

      const isContinuous = direction === 'buy'
        ? nets.every((n) => n > 0)
        : nets.every((n) => n < 0);

      if (!isContinuous) continue;

      const latestQuote = await this.quoteRepo.findOne({
        where: { stockId },
        order: { date: 'DESC' },
      });

      result.push({
        stockId,
        stockName: name,
        continuousDays: days,
        totalNet: nets.reduce((s, n) => s + n, 0),
        latestClose: latestQuote ? Number(latestQuote.close) : 0,
      });
    }

    // 依 totalNet 絕對值排序
    return result.sort((a, b) => Math.abs(b.totalNet) - Math.abs(a.totalNet));
  }

  // ── 輔助方法 ──
  private async getLatestDate(): Promise<string | null> {
    const r = await this.instRepo
      .createQueryBuilder('i')
      .select('MAX(i.date)', 'date')
      .getRawOne<{ date: string }>();
    return r?.date ?? null;
  }

  private getNetField(type: InstType): string {
    return { foreign: 'foreignNet', trust: 'trustNet', dealer: 'dealerNet', total: 'totalNet' }[type];
  }

  private getBuyField(type: InstType): string {
    return { foreign: 'foreignBuy', trust: 'trustBuy', dealer: 'dealerBuy', total: 'foreignBuy' }[type];
  }

  private getSellField(type: InstType): string {
    return { foreign: 'foreignSell', trust: 'trustSell', dealer: 'dealerSell', total: 'foreignSell' }[type];
  }
}
```

---

### Step 3｜InstitutionalController

```typescript
// src/institutional/institutional.controller.ts
import { Controller, Get, Query, UseInterceptors } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { InstitutionalService } from './institutional.service';
import { HttpCacheInterceptor } from '@/common/redis/cache.interceptor';
import { InstitutionalRankingQueryDto, InstitutionalRankingItemDto } from './dto/ranking.dto';
import { ContinuousQueryDto, ContinuousItemDto } from './dto/continuous.dto';

@ApiTags('法人')
@Controller('api/institutional')
@UseInterceptors(HttpCacheInterceptor)
export class InstitutionalController {
  constructor(private readonly service: InstitutionalService) {}

  @Get('ranking')
  @ApiOperation({ summary: '法人買賣超排行', description: '指定日期的三大法人買賣超排行，預設最新交易日。' })
  @ApiResponse({ status: 200, type: [InstitutionalRankingItemDto] })
  getRanking(@Query() query: InstitutionalRankingQueryDto) {
    return this.service.getRanking(
      query.date, query.market ?? 'ALL',
      query.type ?? 'total', query.order ?? 'buy',
      query.limit ?? 20,
    );
  }

  @Get('continuous')
  @ApiOperation({ summary: '連買/連賣篩選', description: '篩選連續 N 日同向買超或賣超的股票。' })
  @ApiResponse({ status: 200, type: [ContinuousItemDto] })
  getContinuous(@Query() query: ContinuousQueryDto) {
    return this.service.getContinuous(
      query.days ?? 3, query.direction ?? 'buy',
      query.type ?? 'total', query.market ?? 'ALL',
    );
  }
}
```

---

### Step 4｜InstitutionalModule + 掛載

```typescript
// src/institutional/institutional.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InstitutionalController } from './institutional.controller';
import { InstitutionalService } from './institutional.service';
import { InstitutionalTradingEntity } from '@/common/database/entities/institutional-trading.entity';
import { StockEntity } from '@/common/database/entities/stock.entity';
import { DailyQuoteEntity } from '@/common/database/entities/daily-quote.entity';

@Module({
  imports: [TypeOrmModule.forFeature([InstitutionalTradingEntity, StockEntity, DailyQuoteEntity])],
  controllers: [InstitutionalController],
  providers: [InstitutionalService],
})
export class InstitutionalModule {}
```

在 `app.module.ts` 加入 `InstitutionalModule`。

---

## 驗收檢查

| API | 測試案例 | 預期結果 |
|-----|---------|---------|
| `GET /api/institutional/ranking` | 無參數 | 回傳最新交易日外資買超排行 20 筆 |
| `GET /api/institutional/ranking?type=trust&order=sell&limit=5` | 投信賣超前 5 | 回傳 5 筆，netAmount 為負數 |
| `GET /api/institutional/ranking?market=TPEX` | 上櫃 | 只含 TPEX 股票 |
| `GET /api/institutional/continuous?days=3&direction=buy` | 連買 3 日 | 回傳所有連買 3 日的股票 |
| `GET /api/institutional/continuous?days=5&direction=sell` | 連賣 5 日 | 每支股票近 5 日 net 均為負 |

---

## 注意事項
- 連買連賣判斷：`nets.every(n => n > 0)` 代表每日淨買超均為正，才算連買
- 排行榜若未指定日期則自動取最新交易日，避免前端每次都要先查詢日期
- `total` 類型的 buy/sell 欄位用外資（foreignBuy/foreignSell）代表，若需三大合計需自行加總
- 連買連賣查詢效能較差（需逐股判斷），快取 TTL 建議設長一點（30 分鐘）


---

---
name: A-09-stock-api-margin-module
description: 建立 Stock API Service 的 Margin 模組，提供融資增減排行與高券資比篩選共 2 支 API。當需要實作 GET /api/margin/ranking、GET /api/margin/high-ratio 時使用此 skill。需在 A-02、A-03、A-05 完成後執行。
---

# A-09｜Margin 模組

## 角色
後端工程師 A — Stock API Service

## 輸入
- A-02 完成（DatabaseModule + Entity）
- A-03 完成（RedisModule）
- A-05 完成（Swagger 設定）

## 輸出
- `GET /api/margin/ranking` — 融資增減排行
- `GET /api/margin/high-ratio` — 高券資比篩選

---

## 目錄結構

```
src/
└── margin/
    ├── margin.module.ts
    ├── margin.controller.ts
    ├── margin.service.ts
    └── dto/
        ├── ranking.dto.ts
        └── high-ratio.dto.ts
```

---

## 執行步驟

### Step 1｜DTO

```typescript
// src/margin/dto/ranking.dto.ts
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsIn, IsDateString, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class MarginRankingQueryDto {
  @ApiPropertyOptional({ example: '2025-01-01', description: '查詢日期，預設最新交易日' })
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional({ enum: ['increase', 'decrease'], default: 'increase', description: '融資增加或減少排行' })
  @IsOptional()
  @IsIn(['increase', 'decrease'])
  order?: string = 'increase';

  @ApiPropertyOptional({ enum: ['TWSE', 'TPEX', 'ALL'], default: 'ALL' })
  @IsOptional()
  @IsIn(['TWSE', 'TPEX', 'ALL'])
  market?: string = 'ALL';

  @ApiPropertyOptional({ example: 20, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export class MarginRankingItemDto {
  @ApiProperty({ example: '2330' })
  stockId: string;

  @ApiProperty({ example: '台積電' })
  stockName: string;

  @ApiProperty({ example: 'TWSE' })
  market: string;

  @ApiProperty({ example: 250000, description: '融資餘額（張）' })
  marginBalance: number;

  @ApiProperty({ example: 5000, description: '融資增減（張），負數為減少' })
  marginChange: number;

  @ApiProperty({ example: 2.04, description: '融資增減率（%）' })
  marginChangeRate: number;

  @ApiProperty({ example: 950.0 })
  latestClose: number;
}
```

```typescript
// src/margin/dto/high-ratio.dto.ts
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsIn, IsNumber, Min, Max, IsInt } from 'class-validator';
import { Type } from 'class-transformer';

export class HighRatioQueryDto {
  @ApiPropertyOptional({ example: 30, default: 30, description: '券資比下限（%）' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  threshold?: number = 30;

  @ApiPropertyOptional({ enum: ['TWSE', 'TPEX', 'ALL'], default: 'ALL' })
  @IsOptional()
  @IsIn(['TWSE', 'TPEX', 'ALL'])
  market?: string = 'ALL';

  @ApiPropertyOptional({ example: 20, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export class HighRatioItemDto {
  @ApiProperty({ example: '2330' })
  stockId: string;

  @ApiProperty({ example: '台積電' })
  stockName: string;

  @ApiProperty({ example: 'TWSE' })
  market: string;

  @ApiProperty({ example: 250000, description: '融資餘額（張）' })
  marginBalance: number;

  @ApiProperty({ example: 85000, description: '融券餘額（張）' })
  shortBalance: number;

  @ApiProperty({ example: 34.0, description: '券資比（%）' })
  ratio: number;

  @ApiProperty({ example: 950.0 })
  latestClose: number;
}
```

---

### Step 2｜MarginService

```typescript
// src/margin/margin.service.ts
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MarginTradingEntity } from '@/common/database/entities/margin-trading.entity';
import { StockEntity } from '@/common/database/entities/stock.entity';
import { DailyQuoteEntity } from '@/common/database/entities/daily-quote.entity';

@Injectable()
export class MarginService {
  constructor(
    @InjectRepository(MarginTradingEntity)
    private marginRepo: Repository<MarginTradingEntity>,

    @InjectRepository(StockEntity)
    private stockRepo: Repository<StockEntity>,

    @InjectRepository(DailyQuoteEntity)
    private quoteRepo: Repository<DailyQuoteEntity>,
  ) {}

  // ── 取最新交易日 ──
  private async getLatestDate(): Promise<string | null> {
    const r = await this.marginRepo
      .createQueryBuilder('m')
      .select('MAX(m.date)', 'date')
      .getRawOne<{ date: string }>();
    return r?.date ?? null;
  }

  // ── 融資增減排行 ──
  async getRanking(date: string | undefined, order: string, market: string, limit: number) {
    const targetDate = date ?? await this.getLatestDate();
    if (!targetDate) return [];

    const orderDir = order === 'increase' ? 'DESC' : 'ASC';

    const qb = this.marginRepo
      .createQueryBuilder('m')
      .innerJoin(StockEntity, 's', 's.id = m.stockId AND s.isActive = true')
      .leftJoin(
        DailyQuoteEntity, 'q',
        'q.stockId = m.stockId AND q.date = m.date',
      )
      .select([
        'm.stockId AS "stockId"',
        's.name AS "stockName"',
        's.market AS "market"',
        'm.marginBalance AS "marginBalance"',
        'm.marginChange AS "marginChange"',
        'q.close AS "latestClose"',
      ])
      .where('m.date = :date', { date: targetDate })
      .orderBy('m.marginChange', orderDir)
      .limit(limit);

    if (market !== 'ALL') {
      qb.andWhere('s.market = :market', { market });
    }

    const rows = await qb.getRawMany<{
      stockId: string; stockName: string; market: string;
      marginBalance: string; marginChange: string; latestClose: string;
    }>();

    return rows.map((r) => {
      const balance = Number(r.marginBalance);
      const change = Number(r.marginChange);
      const prevBalance = balance - change;
      return {
        stockId: r.stockId,
        stockName: r.stockName,
        market: r.market,
        marginBalance: balance,
        marginChange: change,
        marginChangeRate: prevBalance > 0
          ? Math.round((change / prevBalance) * 10000) / 100
          : 0,
        latestClose: r.latestClose ? Number(r.latestClose) : 0,
      };
    });
  }

  // ── 高券資比篩選 ──
  async getHighRatio(threshold: number, market: string, limit: number) {
    const targetDate = await this.getLatestDate();
    if (!targetDate) return [];

    const qb = this.marginRepo
      .createQueryBuilder('m')
      .innerJoin(StockEntity, 's', 's.id = m.stockId AND s.isActive = true')
      .leftJoin(
        DailyQuoteEntity, 'q',
        'q.stockId = m.stockId AND q.date = m.date',
      )
      .select([
        'm.stockId AS "stockId"',
        's.name AS "stockName"',
        's.market AS "market"',
        'm.marginBalance AS "marginBalance"',
        'm.shortBalance AS "shortBalance"',
        'q.close AS "latestClose"',
      ])
      .where('m.date = :date', { date: targetDate })
      // 只取 marginBalance > 0 避免除以零，且券資比超過閾值
      .andWhere('m.marginBalance > 0')
      .andWhere(
        '(CAST(m.shortBalance AS FLOAT) / CAST(m.marginBalance AS FLOAT) * 100) >= :threshold',
        { threshold },
      )
      .orderBy(
        '(CAST(m.shortBalance AS FLOAT) / CAST(m.marginBalance AS FLOAT))',
        'DESC',
      )
      .limit(limit);

    if (market !== 'ALL') {
      qb.andWhere('s.market = :market', { market });
    }

    const rows = await qb.getRawMany<{
      stockId: string; stockName: string; market: string;
      marginBalance: string; shortBalance: string; latestClose: string;
    }>();

    return rows.map((r) => {
      const mb = Number(r.marginBalance);
      const sb = Number(r.shortBalance);
      return {
        stockId: r.stockId,
        stockName: r.stockName,
        market: r.market,
        marginBalance: mb,
        shortBalance: sb,
        ratio: mb > 0 ? Math.round((sb / mb) * 10000) / 100 : 0,
        latestClose: r.latestClose ? Number(r.latestClose) : 0,
      };
    });
  }
}
```

---

### Step 3｜MarginController

```typescript
// src/margin/margin.controller.ts
import { Controller, Get, Query, UseInterceptors } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { MarginService } from './margin.service';
import { HttpCacheInterceptor } from '@/common/redis/cache.interceptor';
import { MarginRankingQueryDto, MarginRankingItemDto } from './dto/ranking.dto';
import { HighRatioQueryDto, HighRatioItemDto } from './dto/high-ratio.dto';

@ApiTags('融資融券')
@Controller('api/margin')
@UseInterceptors(HttpCacheInterceptor)
export class MarginController {
  constructor(private readonly service: MarginService) {}

  @Get('ranking')
  @ApiOperation({ summary: '融資增減排行', description: '依融資增加或減少數量排行。' })
  @ApiResponse({ status: 200, type: [MarginRankingItemDto] })
  getRanking(@Query() query: MarginRankingQueryDto) {
    return this.service.getRanking(
      query.date, query.order ?? 'increase',
      query.market ?? 'ALL', query.limit ?? 20,
    );
  }

  @Get('high-ratio')
  @ApiOperation({ summary: '高券資比篩選', description: '篩選券資比超過閾值的股票，預設 30%。' })
  @ApiResponse({ status: 200, type: [HighRatioItemDto] })
  getHighRatio(@Query() query: HighRatioQueryDto) {
    return this.service.getHighRatio(
      query.threshold ?? 30,
      query.market ?? 'ALL',
      query.limit ?? 20,
    );
  }
}
```

---

### Step 4｜MarginModule + 掛載

```typescript
// src/margin/margin.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MarginController } from './margin.controller';
import { MarginService } from './margin.service';
import { MarginTradingEntity } from '@/common/database/entities/margin-trading.entity';
import { StockEntity } from '@/common/database/entities/stock.entity';
import { DailyQuoteEntity } from '@/common/database/entities/daily-quote.entity';

@Module({
  imports: [TypeOrmModule.forFeature([MarginTradingEntity, StockEntity, DailyQuoteEntity])],
  controllers: [MarginController],
  providers: [MarginService],
})
export class MarginModule {}
```

在 `app.module.ts` 加入 `MarginModule`。

---

## 驗收檢查

| API | 測試案例 | 預期結果 |
|-----|---------|---------|
| `GET /api/margin/ranking` | 無參數 | 回傳融資增加最多排行 20 筆 |
| `GET /api/margin/ranking?order=decrease` | 融資減少 | marginChange 為負數且由小到大 |
| `GET /api/margin/ranking?market=TPEX&limit=10` | 上櫃前 10 | 只含 TPEX 股票 |
| `GET /api/margin/high-ratio` | 預設閾值 30% | ratio 均 >= 30 |
| `GET /api/margin/high-ratio?threshold=50` | 高閾值 | ratio 均 >= 50 |

---

## 注意事項
- 融資增減率公式：`marginChange / (marginBalance - marginChange) * 100`（用前一日餘額為分母）
- 券資比在 DB 層用 SQL 計算，避免把所有資料拉到應用層再過濾（效能較好）
- `marginBalance > 0` 條件必須加，避免被零除的 SQL 錯誤
- 排行榜與高券資比都取最新交易日，無需前端傳入日期（使用者體驗較佳）


---

---
name: A-10-stock-api-screener-module
description: 建立 Stock API Service 的 Screener 模組，提供多條件選股篩選 POST /api/screener API。當需要實作股價範圍、漲跌幅、成交量、法人買超、融資增減等多條件動態篩選時使用此 skill。需在 A-02、A-03、A-05 完成後執行。
---

# A-10｜Screener 模組

## 角色
後端工程師 A — Stock API Service

## 輸入
- A-02 完成（DatabaseModule + Entity）
- A-03 完成（RedisModule）
- A-05 完成（Swagger 設定）

## 輸出
- `POST /api/screener` — 多條件選股篩選

---

## 目錄結構

```
src/
└── screener/
    ├── screener.module.ts
    ├── screener.controller.ts
    ├── screener.service.ts
    └── dto/
        └── screener.dto.ts
```

---

## 執行步驟

### Step 1｜DTO

```typescript
// src/screener/dto/screener.dto.ts
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsNumber, IsIn, IsString, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class ScreenerRequestDto {
  // ── 股價 ──
  @ApiPropertyOptional({ example: 100, description: '股價下限（元）' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  priceMin?: number;

  @ApiPropertyOptional({ example: 1000, description: '股價上限（元）' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  priceMax?: number;

  // ── 漲跌幅 ──
  @ApiPropertyOptional({ example: -5, description: '漲跌幅下限（%）' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-100)
  @Max(100)
  changeMin?: number;

  @ApiPropertyOptional({ example: 10, description: '漲跌幅上限（%）' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-100)
  @Max(100)
  changeMax?: number;

  // ── 成交量 ──
  @ApiPropertyOptional({ example: 1000, description: '最小成交量（張）' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  volumeMin?: number;

  // ── 法人 ──
  @ApiPropertyOptional({ example: 1000000000, description: '外資淨買超下限（元）' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  foreignNetMin?: number;

  @ApiPropertyOptional({ example: 500000000, description: '投信淨買超下限（元）' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  trustNetMin?: number;

  // ── 融資 ──
  @ApiPropertyOptional({ example: 1000, description: '融資增加下限（張）' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  marginChangeMin?: number;

  // ── 基本條件 ──
  @ApiPropertyOptional({ enum: ['TWSE', 'TPEX', 'ALL'], default: 'ALL' })
  @IsOptional()
  @IsIn(['TWSE', 'TPEX', 'ALL'])
  market?: string = 'ALL';

  @ApiPropertyOptional({ example: '半導體', description: '產業別' })
  @IsOptional()
  @IsString()
  sector?: string;
}

export class ScreenerResultItemDto {
  @ApiProperty({ example: '2330' })
  stockId: string;

  @ApiProperty({ example: '台積電' })
  stockName: string;

  @ApiProperty({ example: 'TWSE' })
  market: string;

  @ApiProperty({ example: '半導體' })
  sector: string | null;

  @ApiProperty({ example: 950.0 })
  close: number;

  @ApiProperty({ example: 2.35 })
  changePct: number | null;

  @ApiProperty({ example: 45213 })
  volume: number;

  @ApiProperty({ example: 34200000000, description: '外資淨買超（元）' })
  foreignNet: number | null;

  @ApiProperty({ example: 5000, description: '融資增減（張）' })
  marginChange: number | null;
}

export class ScreenerResponseDto {
  @ApiProperty({ example: 47 })
  total: number;

  @ApiProperty({ type: [ScreenerResultItemDto] })
  items: ScreenerResultItemDto[];
}
```

---

### Step 2｜ScreenerService

```typescript
// src/screener/screener.service.ts
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DailyQuoteEntity } from '@/common/database/entities/daily-quote.entity';
import { StockEntity } from '@/common/database/entities/stock.entity';
import { InstitutionalTradingEntity } from '@/common/database/entities/institutional-trading.entity';
import { MarginTradingEntity } from '@/common/database/entities/margin-trading.entity';
import { ScreenerRequestDto } from './dto/screener.dto';

@Injectable()
export class ScreenerService {
  constructor(
    @InjectRepository(DailyQuoteEntity)
    private quoteRepo: Repository<DailyQuoteEntity>,

    @InjectRepository(StockEntity)
    private stockRepo: Repository<StockEntity>,

    @InjectRepository(InstitutionalTradingEntity)
    private instRepo: Repository<InstitutionalTradingEntity>,

    @InjectRepository(MarginTradingEntity)
    private marginRepo: Repository<MarginTradingEntity>,
  ) {}

  async screen(dto: ScreenerRequestDto) {
    // 1. 取最新交易日
    const latestDate = await this.quoteRepo
      .createQueryBuilder('q')
      .select('MAX(q.date)', 'date')
      .getRawOne<{ date: string }>();

    if (!latestDate?.date) return { total: 0, items: [] };
    const date = latestDate.date;

    // 2. 主查詢：daily_quotes LEFT JOIN stocks LEFT JOIN institutional LEFT JOIN margin
    const qb = this.quoteRepo
      .createQueryBuilder('q')
      .innerJoin(StockEntity, 's', 's.id = q.stockId AND s.isActive = true')
      .leftJoin(
        InstitutionalTradingEntity, 'i',
        'i.stockId = q.stockId AND i.date = q.date',
      )
      .leftJoin(
        MarginTradingEntity, 'm',
        'm.stockId = q.stockId AND m.date = q.date',
      )
      .select([
        'q.stockId AS "stockId"',
        's.name AS "stockName"',
        's.market AS "market"',
        's.sector AS "sector"',
        'q.close AS "close"',
        'q.changePct AS "changePct"',
        'q.volume AS "volume"',
        'i.foreignNet AS "foreignNet"',
        'm.marginChange AS "marginChange"',
      ])
      .where('q.date = :date', { date })
      .limit(200); // 最多回傳 200 筆

    // 3. 動態加入篩選條件
    if (dto.market && dto.market !== 'ALL') {
      qb.andWhere('s.market = :market', { market: dto.market });
    }
    if (dto.sector) {
      qb.andWhere('s.sector = :sector', { sector: dto.sector });
    }
    if (dto.priceMin !== undefined) {
      qb.andWhere('CAST(q.close AS FLOAT) >= :priceMin', { priceMin: dto.priceMin });
    }
    if (dto.priceMax !== undefined) {
      qb.andWhere('CAST(q.close AS FLOAT) <= :priceMax', { priceMax: dto.priceMax });
    }
    if (dto.changeMin !== undefined) {
      qb.andWhere('CAST(q.changePct AS FLOAT) >= :changeMin', { changeMin: dto.changeMin });
    }
    if (dto.changeMax !== undefined) {
      qb.andWhere('CAST(q.changePct AS FLOAT) <= :changeMax', { changeMax: dto.changeMax });
    }
    if (dto.volumeMin !== undefined) {
      qb.andWhere('CAST(q.volume AS FLOAT) >= :volumeMin', { volumeMin: dto.volumeMin });
    }
    if (dto.foreignNetMin !== undefined) {
      qb.andWhere('CAST(i.foreignNet AS FLOAT) >= :foreignNetMin', { foreignNetMin: dto.foreignNetMin });
    }
    if (dto.trustNetMin !== undefined) {
      qb.andWhere('CAST(i.trustNet AS FLOAT) >= :trustNetMin', { trustNetMin: dto.trustNetMin });
    }
    if (dto.marginChangeMin !== undefined) {
      qb.andWhere('CAST(m.marginChange AS FLOAT) >= :marginChangeMin', { marginChangeMin: dto.marginChangeMin });
    }

    // 4. 依成交值排序（預設）
    qb.orderBy('CAST(q.value AS FLOAT)', 'DESC');

    const rows = await qb.getRawMany<{
      stockId: string; stockName: string; market: string; sector: string | null;
      close: string; changePct: string | null; volume: string;
      foreignNet: string | null; marginChange: string | null;
    }>();

    const items = rows.map((r) => ({
      stockId: r.stockId,
      stockName: r.stockName,
      market: r.market,
      sector: r.sector,
      close: Number(r.close),
      changePct: r.changePct != null ? Number(r.changePct) : null,
      volume: Number(r.volume),
      foreignNet: r.foreignNet != null ? Number(r.foreignNet) : null,
      marginChange: r.marginChange != null ? Number(r.marginChange) : null,
    }));

    return { total: items.length, items };
  }
}
```

---

### Step 3｜ScreenerController

```typescript
// src/screener/screener.controller.ts
import { Controller, Post, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ScreenerService } from './screener.service';
import { ScreenerRequestDto, ScreenerResponseDto } from './dto/screener.dto';

@ApiTags('選股')
@Controller('api/screener')
export class ScreenerController {
  constructor(private readonly service: ScreenerService) {}

  @Post()
  @ApiOperation({
    summary: '多條件選股篩選',
    description: '所有條件皆為 optional，可自由組合。回傳最多 200 筆，依成交值排序。',
  })
  @ApiResponse({ status: 200, type: ScreenerResponseDto })
  screen(@Body() dto: ScreenerRequestDto) {
    return this.service.screen(dto);
  }
}
```

---

### Step 4｜ScreenerModule + 掛載

```typescript
// src/screener/screener.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScreenerController } from './screener.controller';
import { ScreenerService } from './screener.service';
import { DailyQuoteEntity } from '@/common/database/entities/daily-quote.entity';
import { StockEntity } from '@/common/database/entities/stock.entity';
import { InstitutionalTradingEntity } from '@/common/database/entities/institutional-trading.entity';
import { MarginTradingEntity } from '@/common/database/entities/margin-trading.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      DailyQuoteEntity, StockEntity,
      InstitutionalTradingEntity, MarginTradingEntity,
    ]),
  ],
  controllers: [ScreenerController],
  providers: [ScreenerService],
})
export class ScreenerModule {}
```

在 `app.module.ts` 加入 `ScreenerModule`。

---

## 驗收檢查

| 測試案例 | Request Body | 預期結果 |
|---------|-------------|---------|
| 空條件 | `{}` | 回傳 200 筆（上限），依成交值排序 |
| 股價篩選 | `{ priceMin: 500 }` | close 均 >= 500 |
| 多條件組合 | `{ priceMin: 100, changeMin: 1, foreignNetMin: 1000000000 }` | 三條件同時滿足 |
| 上市篩選 | `{ market: "TWSE" }` | 只含 TWSE 股票 |
| 產業篩選 | `{ sector: "半導體" }` | 只含半導體股票 |
| 法人條件 | `{ foreignNetMin: 5000000000 }` | foreignNet 均 >= 50 億 |

---

## 注意事項
- Screener 使用 `POST` 而非 `GET`，因為條件可能很多，適合放在 request body
- Screener 不套用 `HttpCacheInterceptor`（條件組合太多，快取 key 複雜，不值得快取）
- `LEFT JOIN` 確保沒有法人或融資資料的股票也能被查到（foreignNet / marginChange 為 null）
- 回傳上限 200 筆，前端需提示使用者加入更多篩選條件縮小範圍
- 所有數值比較在 SQL 層用 `CAST AS FLOAT`，因為 DB 欄位為 `numeric` 型別


---

---
name: A-11-stock-api-news-module
description: 建立 Stock API Service 的 News 模組，提供最新市場新聞與 MOPS 重大訊息共 2 支 API。當需要實作 GET /api/news/latest、GET /api/news/mops 時使用此 skill。需在 A-02、A-03、A-05 完成後執行。
---

# A-11｜News 模組

## 角色
後端工程師 A — Stock API Service

## 輸入
- A-02 完成（DatabaseModule + Entity）
- A-03 完成（RedisModule）
- A-05 完成（Swagger 設定）

## 輸出
- `GET /api/news/latest` — 最新市場新聞（分頁）
- `GET /api/news/mops` — MOPS 重大訊息（分頁）

---

## 目錄結構

```
src/
└── news/
    ├── news.module.ts
    ├── news.controller.ts
    ├── news.service.ts
    └── dto/
        ├── news-query.dto.ts
        └── news-item.dto.ts
```

---

## 執行步驟

### Step 1｜DTO

```typescript
// src/news/dto/news-query.dto.ts
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsIn, IsDateString, IsInt, Min, Max, IsString } from 'class-validator';
import { Type } from 'class-transformer';

export class NewsLatestQueryDto {
  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ example: 20, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 20;

  @ApiPropertyOptional({ enum: ['mops', 'cnyes', 'yahoo', 'moneydj', 'twse'] })
  @IsOptional()
  @IsIn(['mops', 'cnyes', 'yahoo', 'moneydj', 'twse'])
  source?: string;

  @ApiPropertyOptional({ enum: ['major_announcement', 'market_news', 'analyst', 'official'] })
  @IsOptional()
  @IsIn(['major_announcement', 'market_news', 'analyst', 'official'])
  category?: string;
}

export class MopsQueryDto {
  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ example: 20, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 20;

  @ApiPropertyOptional({ example: '2025-01-01', description: '起始日期，預設今日' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ example: '2025-12-31' })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional({ example: '2330', description: '股票代號篩選' })
  @IsOptional()
  @IsString()
  stockId?: string;
}
```

```typescript
// src/news/dto/news-item.dto.ts
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class NewsItemDto {
  @ApiProperty({ example: 'uuid-v4' })
  id: string;

  @ApiProperty({ example: '台積電完成 2024 年第三季財務報告申報' })
  title: string;

  @ApiPropertyOptional({ example: '公開資訊觀測站重大訊息' })
  summary: string | null;

  @ApiProperty({ enum: ['mops', 'cnyes', 'yahoo', 'moneydj', 'twse'] })
  source: string;

  @ApiProperty({ example: 'https://mops.twse.com.tw/...' })
  url: string;

  @ApiProperty({ example: '2025-01-01T14:30:00.000Z' })
  publishedAt: string;

  @ApiProperty({ enum: ['major_announcement', 'market_news', 'analyst', 'official'] })
  category: string;
}

export class PaginatedNewsResponseDto {
  @ApiProperty({ type: [NewsItemDto] })
  items: NewsItemDto[];

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 20 })
  limit: number;

  @ApiProperty({ example: 235 })
  total: number;

  @ApiProperty({ example: 12 })
  totalPages: number;
}
```

---

### Step 2｜NewsService

```typescript
// src/news/news.service.ts
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NewsEntity } from '@/common/database/entities/news.entity';
import { NewsStockRelationEntity } from '@/common/database/entities/news-stock-relation.entity';
import { NewsLatestQueryDto, MopsQueryDto } from './dto/news-query.dto';

@Injectable()
export class NewsService {
  constructor(
    @InjectRepository(NewsEntity)
    private newsRepo: Repository<NewsEntity>,

    @InjectRepository(NewsStockRelationEntity)
    private newsRelRepo: Repository<NewsStockRelationEntity>,
  ) {}

  // ── 最新市場新聞 ──
  async getLatest(query: NewsLatestQueryDto) {
    const { page = 1, limit = 20, source, category } = query;

    const qb = this.newsRepo
      .createQueryBuilder('n')
      .orderBy('n.publishedAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (source) qb.andWhere('n.source = :source', { source });
    if (category) qb.andWhere('n.category = :category', { category });

    const [items, total] = await qb.getManyAndCount();

    return this.buildPaginatedResponse(items, page, limit, total);
  }

  // ── MOPS 重大訊息 ──
  async getMops(query: MopsQueryDto) {
    const { page = 1, limit = 20, from, to, stockId } = query;

    // 預設查詢今日
    const today = new Date().toISOString().split('T')[0];
    const startDate = from ?? today;
    const endDate = to ?? today;

    const qb = this.newsRepo
      .createQueryBuilder('n')
      .where("n.source = 'mops'")
      .andWhere("n.category = 'major_announcement'")
      .andWhere('n.publishedAt >= :startDate', { startDate: `${startDate}T00:00:00Z` })
      .andWhere('n.publishedAt <= :endDate', { endDate: `${endDate}T23:59:59Z` })
      .orderBy('n.publishedAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    // 依股票代號篩選（透過 news_stock_relations）
    if (stockId) {
      qb.innerJoin(
        NewsStockRelationEntity, 'r',
        'r.newsId = n.id AND r.stockId = :stockId',
        { stockId },
      );
    }

    const [items, total] = await qb.getManyAndCount();

    return this.buildPaginatedResponse(items, page, limit, total);
  }

  // ── 建立分頁回應 ──
  private buildPaginatedResponse(
    items: NewsEntity[],
    page: number,
    limit: number,
    total: number,
  ) {
    return {
      items: items.map((n) => ({
        id: n.id,
        title: n.title,
        summary: n.summary,
        source: n.source,
        url: n.url,
        publishedAt: n.publishedAt.toISOString(),
        category: n.category,
      })),
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    };
  }
}
```

---

### Step 3｜NewsController

```typescript
// src/news/news.controller.ts
import { Controller, Get, Query, UseInterceptors } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { NewsService } from './news.service';
import { HttpCacheInterceptor } from '@/common/redis/cache.interceptor';
import { NewsLatestQueryDto, MopsQueryDto } from './dto/news-query.dto';
import { PaginatedNewsResponseDto } from './dto/news-item.dto';

@ApiTags('新聞')
@Controller('api/news')
@UseInterceptors(HttpCacheInterceptor)
export class NewsController {
  constructor(private readonly service: NewsService) {}

  @Get('latest')
  @ApiOperation({
    summary: '最新市場新聞',
    description: '取得所有來源的最新市場新聞，支援分頁與來源/類型篩選。快取 5 分鐘。',
  })
  @ApiResponse({ status: 200, type: PaginatedNewsResponseDto })
  getLatest(@Query() query: NewsLatestQueryDto) {
    return this.service.getLatest(query);
  }

  @Get('mops')
  @ApiOperation({
    summary: 'MOPS 重大訊息',
    description: '公開資訊觀測站重大訊息公告，可依日期區間與股票代號篩選。預設查詢今日。',
  })
  @ApiResponse({ status: 200, type: PaginatedNewsResponseDto })
  getMops(@Query() query: MopsQueryDto) {
    return this.service.getMops(query);
  }
}
```

---

### Step 4｜NewsModule + 掛載

```typescript
// src/news/news.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NewsController } from './news.controller';
import { NewsService } from './news.service';
import { NewsEntity } from '@/common/database/entities/news.entity';
import { NewsStockRelationEntity } from '@/common/database/entities/news-stock-relation.entity';

@Module({
  imports: [TypeOrmModule.forFeature([NewsEntity, NewsStockRelationEntity])],
  controllers: [NewsController],
  providers: [NewsService],
})
export class NewsModule {}
```

在 `app.module.ts` 加入 `NewsModule`。

---

### Step 5｜完整 AppModule（所有模組掛載完成）

```typescript
// src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from '@/common/database/database.module';
import { RedisModule } from '@/common/redis/redis.module';
import { HealthController } from '@/common/health/health.controller';
import { MarketModule } from '@/market/market.module';
import { StocksModule } from '@/stocks/stocks.module';
import { InstitutionalModule } from '@/institutional/institutional.module';
import { MarginModule } from '@/margin/margin.module';
import { ScreenerModule } from '@/screener/screener.module';
import { NewsModule } from '@/news/news.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    RedisModule,
    MarketModule,
    StocksModule,
    InstitutionalModule,
    MarginModule,
    ScreenerModule,
    NewsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
```

---

## 驗收檢查

| API | 測試案例 | 預期結果 |
|-----|---------|---------|
| `GET /api/news/latest` | 無參數 | 回傳 20 筆最新新聞，依時間排序 |
| `GET /api/news/latest?source=mops` | MOPS 篩選 | source 均為 mops |
| `GET /api/news/latest?category=major_announcement` | 重大訊息 | category 均為 major_announcement |
| `GET /api/news/mops` | 無參數 | 回傳今日 MOPS 公告 |
| `GET /api/news/mops?stockId=2330` | 依股票篩選 | 只含與 2330 相關的公告 |
| `GET /api/news/mops?from=2025-01-01&to=2025-01-31` | 日期區間 | 只含該月的公告 |
| 快取 | 連續呼叫兩次 latest | 第二次來自 Redis（TTL 5 分鐘）|
| Swagger | `/api/docs` 新聞 Tag | 2 支 API 文件完整 |

---

## 後端 A 模組總覽（A-11 完成後）

| 模組 | API 數 | Swagger Tag |
|------|-------|------------|
| Market | 3 支 | 大盤 |
| Stocks | 6 支 | 個股 |
| Institutional | 2 支 | 法人 |
| Margin | 2 支 | 融資融券 |
| Screener | 1 支 | 選股 |
| News | 2 支 | 新聞 |
| 健康檢查 | 1 支 | 系統 |
| **合計** | **17 支** | |

---

## 注意事項
- MOPS 查詢預設今日，若資料庫尚無今日資料（爬蟲未跑）則回傳空列表而非錯誤
- `publishedAt` 存 UTC 時間，前端顯示時需轉換台灣時區（UTC+8）
- 新聞快取 TTL：latest 5 分鐘、mops 10 分鐘（MOPS 更新頻率較低）
- `stockId` 篩選透過 `news_stock_relations` INNER JOIN，效能依賴 `stock_id` 索引


---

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

---
name: B-02-auth-service-database-module
description: 建立 Auth Service 的 DatabaseModule 與所有 TypeORM Entity。當需要連接 members DB、建立 users/watchlists/user_alerts/refresh_tokens entity、設定 password_hash nullable 支援 Google 登入時使用此 skill。需在 B-01 完成後執行。
---

# B-02｜資料庫模組 + Member Entity

## 角色
後端工程師 B — Auth Service

## 輸入
- B-01 完成（Auth Service 骨架）
- members DB Schema 設計
- `.env` 中的 `DATABASE_URL`（指向 postgres-members:5433）

## 輸出
- `DatabaseModule`（連接 members DB）
- 4 個 TypeORM Entity（User、Watchlist、UserAlert、RefreshToken）

---

## 目錄結構

```
src/
└── common/
    └── database/
        ├── database.module.ts
        └── entities/
            ├── user.entity.ts
            ├── watchlist.entity.ts
            ├── user-alert.entity.ts
            └── refresh-token.entity.ts
```

---

## 執行步驟

### Step 1｜DatabaseModule

```typescript
// src/common/database/database.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.get<string>('DATABASE_URL'),
        entities: [__dirname + '/entities/*.entity{.ts,.js}'],
        synchronize: false,
        logging: ['error', 'warn'],
        extra: {
          max: 10,
          idleTimeoutMillis: 30000,
          connectionTimeoutMillis: 5000,
        },
        ssl: config.get('NODE_ENV') === 'production'
          ? { rejectUnauthorized: false }
          : false,
      }),
    }),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
```

---

### Step 2｜UserEntity

```typescript
// src/common/database/entities/user.entity.ts
import {
  Entity, Column, PrimaryGeneratedColumn,
  CreateDateColumn, UpdateDateColumn, Index,
} from 'typeorm';

export enum AuthProvider {
  LOCAL = 'local',
  GOOGLE = 'google',
  BOTH = 'both',
}

@Entity('users')
export class UserEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 255 })
  email: string;

  // nullable：Google 登入無密碼
  @Column({ type: 'varchar', length: 255, nullable: true, name: 'password_hash' })
  passwordHash: string | null;

  @Column({ type: 'varchar', length: 50 })
  nickname: string;

  // Google OAuth ID
  @Index({ unique: true, where: 'google_id IS NOT NULL' })
  @Column({ type: 'varchar', length: 100, nullable: true, name: 'google_id' })
  googleId: string | null;

  // Google 大頭貼 URL
  @Column({ type: 'varchar', length: 500, nullable: true, name: 'avatar_url' })
  avatarUrl: string | null;

  @Column({
    type: 'enum',
    enum: AuthProvider,
    default: AuthProvider.LOCAL,
    name: 'auth_provider',
  })
  authProvider: AuthProvider;

  @Column({ type: 'boolean', default: true, name: 'is_active' })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
```

---

### Step 3｜WatchlistEntity

```typescript
// src/common/database/entities/watchlist.entity.ts
import {
  Entity, Column, PrimaryGeneratedColumn,
  CreateDateColumn, Index, ManyToOne, JoinColumn,
} from 'typeorm';
import { UserEntity } from './user.entity';

@Entity('watchlists')
@Index(['userId', 'stockId'], { unique: true }) // 同一使用者不能重複加同一股票
export class WatchlistEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'user_id' })
  userId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;

  @Column({ type: 'varchar', length: 10, name: 'stock_id' })
  stockId: string;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @CreateDateColumn({ name: 'added_at' })
  addedAt: Date;
}
```

---

### Step 4｜UserAlertEntity

```typescript
// src/common/database/entities/user-alert.entity.ts
import {
  Entity, Column, PrimaryGeneratedColumn,
  CreateDateColumn, ManyToOne, JoinColumn,
} from 'typeorm';
import { UserEntity } from './user.entity';

export enum AlertType {
  PRICE_ABOVE = 'price_above',
  PRICE_BELOW = 'price_below',
  VOLUME_ABOVE = 'volume_above',
}

@Entity('user_alerts')
export class UserAlertEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'user_id' })
  userId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;

  @Column({ type: 'varchar', length: 10, name: 'stock_id' })
  stockId: string;

  @Column({ type: 'enum', enum: AlertType, name: 'alert_type' })
  alertType: AlertType;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  threshold: number;

  @Column({ type: 'boolean', default: false, name: 'is_triggered' })
  isTriggered: boolean;

  @Column({ type: 'boolean', default: true, name: 'is_active' })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
```

---

### Step 5｜RefreshTokenEntity

```typescript
// src/common/database/entities/refresh-token.entity.ts
import {
  Entity, Column, PrimaryGeneratedColumn,
  CreateDateColumn, ManyToOne, JoinColumn, Index,
} from 'typeorm';
import { UserEntity } from './user.entity';

@Entity('refresh_tokens')
export class RefreshTokenEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'user_id' })
  @Index()
  userId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;

  // 儲存 hash 而非明文（安全性）
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 255, name: 'token_hash' })
  tokenHash: string;

  @Index()
  @Column({ type: 'timestamptz', name: 'expires_at' })
  expiresAt: Date;

  // revoke 時設定此欄位
  @Column({ type: 'timestamptz', nullable: true, name: 'revoked_at' })
  revokedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
```

---

### Step 6｜掛載至 AppModule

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
| DB 連線 | `pnpm dev` 啟動 | 無 connection error |
| Entity 欄位 | 對照 members DB Schema | 所有欄位名稱/型別一致 |
| nullable 設定 | 查看 UserEntity | `passwordHash` 為 `nullable: true` |
| 唯一索引 | 查看 WatchlistEntity | `(userId, stockId)` 複合唯一 |
| 型別 | `pnpm type-check` | 無錯誤 |

---

## 注意事項
- `passwordHash` 必須設 `nullable: true`，Google 登入使用者無密碼
- `googleId` 的 unique index 加上 `WHERE google_id IS NOT NULL`，避免多個 null 值衝突
- `RefreshToken` 儲存 hash 不儲存明文，即使資料庫洩漏也無法直接使用 token
- `onDelete: 'CASCADE'` 確保刪除使用者時，相關的 watchlist / alert / token 自動清除
- `synchronize: false` 必須設定，Schema 由 init.sql + migration 管理


---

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

---
name: B-04-auth-service-jwt-core
description: 建立 Auth Service 的 JWT 認證核心，包含 JwtStrategy、JwtAuthGuard、TokenService（產生/驗證 access_token 與 refresh_token）、Refresh Token Rotation、定期清除過期 token。需在 B-02、B-03 完成後執行。
---

# B-04｜JWT 認證核心

## 角色
後端工程師 B — Auth Service

## 輸入
- B-02 完成（UserEntity、RefreshTokenEntity）
- B-03 完成（基礎設施模組）
- `.env` 中的 `JWT_SECRET`、`JWT_ACCESS_EXPIRES_IN`、`JWT_REFRESH_EXPIRES_DAYS`

## 輸出
- `JwtStrategy`（驗證 Bearer token）
- `JwtAuthGuard`（保護需登入的路由）
- `TokenService`（產生 / 驗證 / Revoke token）
- `TokenCleanupService`（定期清除過期 token）

---

## 目錄結構

```
src/
└── auth/
    ├── strategies/
    │   └── jwt.strategy.ts
    ├── guards/
    │   └── jwt-auth.guard.ts
    └── token/
        ├── token.service.ts
        └── token-cleanup.service.ts
```

---

## 執行步驟

### Step 1｜JWT Payload 型別

```typescript
// src/auth/interfaces/jwt-payload.interface.ts
export interface JwtPayload {
  sub: string;   // userId
  email: string;
  iat?: number;  // issued at（JWT 自動填入）
  exp?: number;  // expires at（JWT 自動填入）
}

// request.user 掛載的型別
export interface RequestUser {
  userId: string;
  email: string;
}
```

---

### Step 2｜JwtStrategy

```typescript
// src/auth/strategies/jwt.strategy.ts
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { JwtPayload, RequestUser } from '../interfaces/jwt-payload.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(config: ConfigService) {
    super({
      // 從 Authorization: Bearer <token> 取出 token
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('JWT_SECRET')!,
    });
  }

  // JWT 驗證通過後，此方法回傳的值會掛載至 request.user
  validate(payload: JwtPayload): RequestUser {
    if (!payload.sub || !payload.email) {
      throw new UnauthorizedException('無效的 Token');
    }
    return { userId: payload.sub, email: payload.email };
  }
}
```

---

### Step 3｜JwtAuthGuard

```typescript
// src/auth/guards/jwt-auth.guard.ts
import { Injectable, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Observable } from 'rxjs';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext): boolean | Promise<boolean> | Observable<boolean> {
    return super.canActivate(context);
  }

  // 統一錯誤格式
  handleRequest<T>(err: Error | null, user: T): T {
    if (err || !user) {
      throw new UnauthorizedException('請先登入或 Token 已過期');
    }
    return user;
  }
}
```

---

### Step 4｜TokenService

```typescript
// src/auth/token/token.service.ts
import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { createHash, randomUUID } from 'crypto';
import { RefreshTokenEntity } from '@/common/database/entities/refresh-token.entity';
import { JwtPayload } from '../interfaces/jwt-payload.interface';

@Injectable()
export class TokenService {
  private readonly logger = new Logger(TokenService.name);
  private readonly refreshExpiresDays: number;

  constructor(
    private jwtService: JwtService,
    private config: ConfigService,
    @InjectRepository(RefreshTokenEntity)
    private tokenRepo: Repository<RefreshTokenEntity>,
  ) {
    this.refreshExpiresDays = parseInt(
      this.config.get<string>('JWT_REFRESH_EXPIRES_DAYS', '7'),
      10,
    );
  }

  // ── Access Token ──
  generateAccessToken(userId: string, email: string): string {
    const payload: JwtPayload = { sub: userId, email };
    return this.jwtService.sign(payload);
  }

  // ── Refresh Token（UUID → hash → 存 DB）──
  async generateRefreshToken(userId: string): Promise<string> {
    const rawToken = randomUUID();           // 明文（回給使用者）
    const tokenHash = this.hash(rawToken);  // hash（存 DB）

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + this.refreshExpiresDays);

    await this.tokenRepo.save({
      userId,
      tokenHash,
      expiresAt,
      revokedAt: null,
    });

    return rawToken;
  }

  // ── 驗證 Refresh Token ──
  async verifyRefreshToken(rawToken: string): Promise<RefreshTokenEntity> {
    const tokenHash = this.hash(rawToken);
    const token = await this.tokenRepo.findOne({ where: { tokenHash } });

    if (!token) {
      throw new UnauthorizedException('Refresh Token 不存在或已失效');
    }
    if (token.revokedAt) {
      throw new UnauthorizedException('Refresh Token 已被撤銷');
    }
    if (token.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh Token 已過期');
    }

    return token;
  }

  // ── Revoke 單一 Token（Refresh Token Rotation）──
  async revokeToken(rawToken: string): Promise<void> {
    const tokenHash = this.hash(rawToken);
    await this.tokenRepo.update(
      { tokenHash },
      { revokedAt: new Date() },
    );
  }

  // ── Revoke 使用者所有 Token（登出全部裝置 / 刪除帳號）──
  async revokeAllUserTokens(userId: string): Promise<void> {
    await this.tokenRepo.update(
      { userId, revokedAt: undefined },
      { revokedAt: new Date() },
    );
    this.logger.log(`Revoked all tokens for user ${userId}`);
  }

  // ── Rotation：revoke 舊 token，產生新 access + refresh ──
  async rotateTokens(
    rawRefreshToken: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const existing = await this.verifyRefreshToken(rawRefreshToken);

    // Revoke 舊 token
    await this.revokeToken(rawRefreshToken);

    // 產生新 token pair
    const accessToken = this.generateAccessToken(existing.userId, '');
    const refreshToken = await this.generateRefreshToken(existing.userId);

    return { accessToken, refreshToken };
  }

  // ── 清除過期 token（由 TokenCleanupService 呼叫）──
  async deleteExpiredTokens(): Promise<number> {
    const result = await this.tokenRepo.delete({
      expiresAt: LessThan(new Date()),
    });
    return result.affected ?? 0;
  }

  private hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
```

---

### Step 5｜TokenCleanupService（定期清除）

```typescript
// src/auth/token/token-cleanup.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { TokenService } from './token.service';

@Injectable()
export class TokenCleanupService {
  private readonly logger = new Logger(TokenCleanupService.name);

  constructor(private tokenService: TokenService) {}

  // 每天凌晨 2 點清除過期 token
  @Cron(CronExpression.EVERY_DAY_AT_2AM, { timeZone: 'Asia/Taipei' })
  async handleCleanup(): Promise<void> {
    const count = await this.tokenService.deleteExpiredTokens();
    this.logger.log(`Cleaned up ${count} expired refresh tokens`);
  }
}
```

---

### Step 6｜AuthCoreModule

```typescript
// src/auth/auth-core.module.ts
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtStrategy } from './strategies/jwt.strategy';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { TokenService } from './token/token.service';
import { TokenCleanupService } from './token/token-cleanup.service';
import { RefreshTokenEntity } from '@/common/database/entities/refresh-token.entity';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: config.get<string>('JWT_ACCESS_EXPIRES_IN', '15m'),
        },
      }),
    }),
    ScheduleModule.forRoot(),
    TypeOrmModule.forFeature([RefreshTokenEntity]),
  ],
  providers: [JwtStrategy, JwtAuthGuard, TokenService, TokenCleanupService],
  exports: [JwtAuthGuard, TokenService, JwtModule],
})
export class AuthCoreModule {}
```

---

### Step 7｜掛載至 AppModule

```typescript
// src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from '@/common/database/database.module';
import { AuthCoreModule } from '@/auth/auth-core.module';
import { HealthController } from '@/common/health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    AuthCoreModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
```

---

## Refresh Token Rotation 流程

```
使用者 → POST /api/auth/refresh { refresh_token: "xxx" }
           │
           ├─ 1. hash("xxx") 查 DB
           ├─ 2. 驗證未過期、未 revoke
           ├─ 3. revokedAt = now()（舊 token 失效）
           ├─ 4. 產生新 access_token（15 分鐘）
           ├─ 5. 產生新 refresh_token（7 天），存 DB
           └─ 回傳 { access_token, refresh_token }
```

---

## 驗收檢查

| 項目 | 方式 | 預期結果 |
|------|------|---------|
| Access Token 產生 | `generateAccessToken()` | 回傳有效 JWT |
| Refresh Token 產生 | `generateRefreshToken()` | DB 新增一筆 hash 記錄 |
| Token 驗證 | `verifyRefreshToken()` | 過期 / revoked 拋出 401 |
| Rotation | 呼叫兩次 refresh | 第一個 token revoke，第二個有效 |
| 定期清除 | 手動呼叫 `deleteExpiredTokens()` | 過期筆數被刪除 |
| JwtAuthGuard | 不帶 token 呼叫受保護路由 | 401 統一錯誤格式 |

---

## 注意事項
- DB 只儲存 `sha256(token)`，即使 DB 洩漏也無法偽造 token
- `rotateTokens()` 中的 userId 取自 DB 記錄，不信任 request 傳入的 userId
- `@Cron` 需要 `ScheduleModule.forRoot()` 才能運作
- `revokeAllUserTokens()` 使用 `update` 而非 `delete`，保留審計記錄


---

---
name: B-05-auth-service-local-auth
description: 建立 Auth Service 的一般認證模組，實作 POST /api/auth/register、POST /api/auth/login、POST /api/auth/refresh、POST /api/auth/logout 四支 API。包含 bcrypt 密碼加密、email 唯一性驗證、Refresh Token Rotation。需在 B-02、B-04 完成後執行。
---

# B-05｜一般認證模組

## 角色
後端工程師 B — Auth Service

## 輸入
- B-02 完成（UserEntity、RefreshTokenEntity）
- B-04 完成（JwtAuthGuard、TokenService）
- B-03 完成（IsStrongPassword validator）

## 輸出
- `POST /api/auth/register` — 註冊
- `POST /api/auth/login` — 登入
- `POST /api/auth/refresh` — Token 刷新
- `POST /api/auth/logout` — 登出

---

## 目錄結構

```
src/
└── auth/
    ├── auth.module.ts
    ├── auth.controller.ts
    ├── auth.service.ts
    └── dto/
        ├── register.dto.ts
        ├── login.dto.ts
        ├── refresh-token.dto.ts
        └── auth-response.dto.ts
```

---

## 執行步驟

### Step 1｜DTO

```typescript
// src/auth/dto/register.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength, MaxLength, IsOptional } from 'class-validator';
import { IsStrongPassword } from '@/common/validators/is-strong-password.validator';

export class RegisterDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail({}, { message: '請輸入有效的電子郵件' })
  email: string;

  // Google 登入不需要密碼（optional）
  @ApiProperty({ example: 'Abc12345', required: false })
  @IsOptional()
  @IsString()
  @MinLength(8)
  @IsStrongPassword()
  password?: string;

  @ApiProperty({ example: '王小明' })
  @IsString()
  @MinLength(2, { message: '暱稱至少 2 個字元' })
  @MaxLength(20, { message: '暱稱最多 20 個字元' })
  nickname: string;
}
```

```typescript
// src/auth/dto/login.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Abc12345' })
  @IsString()
  @MinLength(1)
  password: string;
}
```

```typescript
// src/auth/dto/refresh-token.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({ example: 'uuid-refresh-token' })
  @IsString()
  @IsNotEmpty()
  refresh_token: string;
}
```

```typescript
// src/auth/dto/auth-response.dto.ts
import { ApiProperty } from '@nestjs/swagger';

export class AuthUserDto {
  @ApiProperty({ example: 'uuid-v4' })
  id: string;

  @ApiProperty({ example: 'user@example.com' })
  email: string;

  @ApiProperty({ example: '王小明' })
  nickname: string;

  @ApiProperty({ example: null, nullable: true })
  avatarUrl: string | null;

  @ApiProperty({ enum: ['local', 'google', 'both'] })
  authProvider: string;
}

export class AuthResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  access_token: string;

  @ApiProperty({ example: 'uuid-refresh-token' })
  refresh_token: string;

  @ApiProperty({ type: AuthUserDto })
  user: AuthUserDto;
}
```

---

### Step 2｜AuthService

```typescript
// src/auth/auth.service.ts
import {
  Injectable, ConflictException,
  UnauthorizedException, Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { UserEntity, AuthProvider } from '@/common/database/entities/user.entity';
import { TokenService } from './token/token.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(UserEntity)
    private userRepo: Repository<UserEntity>,
    private tokenService: TokenService,
  ) {}

  // ── 建立回應物件的輔助方法 ──
  private toUserDto(user: UserEntity) {
    return {
      id: user.id,
      email: user.email,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      authProvider: user.authProvider,
    };
  }

  private async issueTokens(userId: string, email: string) {
    const accessToken = this.tokenService.generateAccessToken(userId, email);
    const refreshToken = await this.tokenService.generateRefreshToken(userId);
    return { accessToken, refreshToken };
  }

  // ── 註冊 ──
  async register(dto: RegisterDto) {
    // 1. 檢查 email 是否已存在
    const existing = await this.userRepo.findOne({ where: { email: dto.email } });
    if (existing) {
      throw new ConflictException('此 Email 已被註冊');
    }

    // 2. hash 密碼
    const passwordHash = dto.password
      ? await bcrypt.hash(dto.password, 10)
      : null;

    // 3. 建立使用者
    const user = await this.userRepo.save({
      email: dto.email,
      passwordHash,
      nickname: dto.nickname,
      authProvider: AuthProvider.LOCAL,
      isActive: true,
    });

    // 4. 產生 token
    const { accessToken, refreshToken } = await this.issueTokens(user.id, user.email);

    this.logger.log(`User registered: ${user.email}`);
    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      user: this.toUserDto(user),
    };
  }

  // ── 登入 ──
  async login(dto: LoginDto) {
    // 1. 查詢使用者（email 不存在 or 密碼錯誤都回相同訊息，防止資訊洩漏）
    const user = await this.userRepo.findOne({
      where: { email: dto.email, isActive: true },
    });

    const GENERIC_ERROR = '帳號或密碼不正確';

    if (!user) throw new UnauthorizedException(GENERIC_ERROR);

    // 2. Google 帳號沒有密碼，無法用一般方式登入
    if (!user.passwordHash) {
      throw new UnauthorizedException('此帳號使用 Google 登入，請點擊「使用 Google 登入」');
    }

    // 3. 驗證密碼
    const isValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isValid) throw new UnauthorizedException(GENERIC_ERROR);

    // 4. 產生 token
    const { accessToken, refreshToken } = await this.issueTokens(user.id, user.email);

    this.logger.log(`User logged in: ${user.email}`);
    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      user: this.toUserDto(user),
    };
  }

  // ── Refresh Token Rotation ──
  async refresh(rawRefreshToken: string) {
    // verifyRefreshToken 會驗證有效性，rotateTokens 會 revoke 舊 token
    const { accessToken, refreshToken } = await this.tokenService.rotateTokens(rawRefreshToken);

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
    };
  }

  // ── 登出（revoke refresh token）──
  async logout(userId: string, rawRefreshToken: string) {
    await this.tokenService.revokeToken(rawRefreshToken);
    this.logger.log(`User logged out: ${userId}`);
  }
}
```

---

### Step 3｜AuthController

```typescript
// src/auth/auth.controller.ts
import {
  Controller, Post, Body, HttpCode, HttpStatus,
  UseGuards, Request,
} from '@nestjs/common';
import {
  ApiTags, ApiOperation, ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { RequestUser } from './interfaces/jwt-payload.interface';

@ApiTags('認證')
@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: '使用者註冊' })
  @ApiResponse({ status: 201, type: AuthResponseDto })
  @ApiResponse({ status: 409, description: 'Email 已被註冊' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '使用者登入' })
  @ApiResponse({ status: 200, type: AuthResponseDto })
  @ApiResponse({ status: 401, description: '帳號或密碼不正確' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '刷新 Access Token', description: '使用 Refresh Token 取得新 token pair（Rotation 機制）。' })
  @ApiResponse({ status: 200, description: '新的 access_token 與 refresh_token' })
  @ApiResponse({ status: 401, description: 'Refresh Token 無效或已過期' })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refresh_token);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: '登出', description: 'Revoke Refresh Token，需帶 Bearer token。' })
  @ApiResponse({ status: 204, description: '登出成功' })
  async logout(
    @Request() req: { user: RequestUser },
    @Body() dto: RefreshTokenDto,
  ) {
    await this.authService.logout(req.user.userId, dto.refresh_token);
  }
}
```

---

### Step 4｜AuthModule

```typescript
// src/auth/auth.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthCoreModule } from './auth-core.module';
import { UserEntity } from '@/common/database/entities/user.entity';

@Module({
  imports: [
    AuthCoreModule,
    TypeOrmModule.forFeature([UserEntity]),
  ],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
```

在 `app.module.ts` 加入 `AuthModule`。

---

## 驗收檢查

| API | 測試案例 | 預期結果 |
|-----|---------|---------|
| `POST /api/auth/register` | 新 email | 201 + access_token + refresh_token + user |
| `POST /api/auth/register` | 重複 email | 409 ConflictException |
| `POST /api/auth/login` | 正確帳密 | 200 + token pair |
| `POST /api/auth/login` | 錯誤密碼 | 401（不透露是密碼錯還是帳號不存在）|
| `POST /api/auth/refresh` | 有效 token | 200 + 新 token pair，舊 token 失效 |
| `POST /api/auth/refresh` | 已使用 token | 401 |
| `POST /api/auth/logout` | 有效 JWT | 204，refresh token revoked |
| `POST /api/auth/logout` | 無 JWT | 401 |

---

## 注意事項
- 登入失敗統一回傳「帳號或密碼不正確」，不透露帳號是否存在（防帳號枚舉攻擊）
- `bcrypt.hash(password, 10)` 的 salt rounds = 10，平衡安全性與效能
- `logout` 需要帶 `refresh_token` 在 body，因為同一帳號可能有多個裝置的 token
- `POST /refresh` 不需要帶 JWT（使用者 access_token 已過期），只需帶 refresh_token


---

---
name: B-06-auth-service-google-oauth
description: 建立 Auth Service 的 Google OAuth 模組，實作 GET /api/auth/google 與 GET /api/auth/google/callback。包含 GoogleStrategy、三種帳號情境處理（新帳號/綁定/已存在）、Redirect 前端帶 token。需在 B-02、B-04、B-05 完成後執行。
---

# B-06｜Google OAuth 模組

## 角色
後端工程師 B — Auth Service

## 輸入
- B-02 完成（UserEntity）
- B-04 完成（TokenService）
- B-05 完成（AuthService）
- Google Cloud Console 憑證（CLIENT_ID、CLIENT_SECRET）

## 輸出
- `GET /api/auth/google` — 導向 Google 授權頁
- `GET /api/auth/google/callback` — 處理 callback，redirect 前端帶 token

---

## 目錄結構

```
src/
└── auth/
    ├── strategies/
    │   └── google.strategy.ts
    ├── guards/
    │   └── google-auth.guard.ts
    └── google/
        └── google-oauth.controller.ts
```

---

## 執行步驟

### Step 1｜Google Cloud Console 設定

1. 前往 [Google Cloud Console](https://console.cloud.google.com/)
2. 建立新專案（或使用現有）
3. 左側選單：**APIs & Services → Credentials**
4. 點擊 **+ CREATE CREDENTIALS → OAuth 2.0 Client IDs**
5. Application type 選 **Web application**
6. 設定 Authorized redirect URIs：
   - 開發：`http://localhost:3001/api/auth/google/callback`
   - 正式：`https://yourdomain.com/api/auth/google/callback`
7. 取得 **CLIENT_ID** 與 **CLIENT_SECRET** 填入 `.env`

8. 前往 **OAuth consent screen** 設定：
   - App name：台股盤後資料站
   - User support email
   - Scopes：`email`、`profile`（openid）

---

### Step 2｜GoogleStrategy

```typescript
// src/auth/strategies/google.strategy.ts
import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, VerifyCallback, Profile } from 'passport-google-oauth20';
import { ConfigService } from '@nestjs/config';

export interface GoogleProfile {
  googleId: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
}

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(config: ConfigService) {
    super({
      clientID: config.get<string>('GOOGLE_CLIENT_ID')!,
      clientSecret: config.get<string>('GOOGLE_CLIENT_SECRET')!,
      callbackURL: config.get<string>('GOOGLE_CALLBACK_URL')!,
      scope: ['email', 'profile'],
    });
  }

  // Passport 驗證通過後，此方法回傳的值掛載至 request.user
  validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
    done: VerifyCallback,
  ): void {
    const email = profile.emails?.[0]?.value;
    if (!email) {
      done(new Error('Google 帳號未提供 Email'), undefined);
      return;
    }

    const googleProfile: GoogleProfile = {
      googleId: profile.id,
      email,
      displayName: profile.displayName,
      avatarUrl: profile.photos?.[0]?.value ?? null,
    };

    done(null, googleProfile);
  }
}
```

---

### Step 3｜GoogleAuthGuard

```typescript
// src/auth/guards/google-auth.guard.ts
import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class GoogleAuthGuard extends AuthGuard('google') {}
```

---

### Step 4｜GoogleOAuthService（帳號處理邏輯）

```typescript
// src/auth/google/google-oauth.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserEntity, AuthProvider } from '@/common/database/entities/user.entity';
import { TokenService } from '../token/token.service';
import { GoogleProfile } from '../strategies/google.strategy';

@Injectable()
export class GoogleOAuthService {
  private readonly logger = new Logger(GoogleOAuthService.name);

  constructor(
    @InjectRepository(UserEntity)
    private userRepo: Repository<UserEntity>,
    private tokenService: TokenService,
  ) {}

  async handleGoogleCallback(profile: GoogleProfile) {
    const { googleId, email, displayName, avatarUrl } = profile;

    // ── 情境一：查詢 DB by google_id ──
    let user = await this.userRepo.findOne({ where: { googleId } });

    if (user) {
      this.logger.log(`Google login (existing): ${email}`);
    }

    // ── 情境二：查詢 DB by email（本地帳號綁定 Google）──
    if (!user) {
      user = await this.userRepo.findOne({ where: { email } });

      if (user) {
        // 綁定 Google 資訊
        user.googleId = googleId;
        user.avatarUrl = avatarUrl;
        user.authProvider = AuthProvider.BOTH;
        await this.userRepo.save(user);
        this.logger.log(`Google binding (merged): ${email}`);
      }
    }

    // ── 情境三：全新 Google 使用者 ──
    if (!user) {
      user = await this.userRepo.save({
        email,
        passwordHash: null,              // Google 登入無密碼
        nickname: displayName,
        googleId,
        avatarUrl,
        authProvider: AuthProvider.GOOGLE,
        isActive: true,
      });
      this.logger.log(`Google register (new): ${email}`);
    }

    // 產生 token pair
    const accessToken = this.tokenService.generateAccessToken(user.id, user.email);
    const refreshToken = await this.tokenService.generateRefreshToken(user.id);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        nickname: user.nickname,
        avatarUrl: user.avatarUrl,
        authProvider: user.authProvider,
      },
    };
  }
}
```

---

### Step 5｜GoogleOAuthController

```typescript
// src/auth/google/google-oauth.controller.ts
import {
  Controller, Get, UseGuards,
  Request, Res, Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { GoogleAuthGuard } from '../guards/google-auth.guard';
import { GoogleOAuthService } from './google-oauth.service';
import { GoogleProfile } from '../strategies/google.strategy';

@ApiTags('Google OAuth')
@Controller('api/auth/google')
export class GoogleOAuthController {
  private readonly logger = new Logger(GoogleOAuthController.name);

  constructor(
    private readonly googleOAuthService: GoogleOAuthService,
    private readonly config: ConfigService,
  ) {}

  // 此路由會觸發 Google 授權頁重導向
  // 無法直接在 Swagger 測試，需用瀏覽器訪問
  @Get()
  @UseGuards(GoogleAuthGuard)
  @ApiOperation({
    summary: '發起 Google OAuth 授權',
    description: '此 API 會重導向至 Google 授權頁面，無法在 Swagger 直接測試。請用瀏覽器訪問。',
  })
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  initiateGoogleAuth(): void {}

  @Get('callback')
  @UseGuards(GoogleAuthGuard)
  @ApiOperation({
    summary: 'Google OAuth Callback',
    description: 'Google 授權後的 callback，處理完成後 redirect 前端帶 token。',
  })
  async googleCallback(
    @Request() req: { user: GoogleProfile },
    @Res() res: Response,
  ): Promise<void> {
    const frontendUrl = this.config.get<string>('FRONTEND_URL', 'http://localhost:3000');

    try {
      const { accessToken, refreshToken } = await this.googleOAuthService.handleGoogleCallback(
        req.user,
      );

      // Redirect 前端帶 token（query string）
      // 前端 /auth/callback 頁面負責解析並存入 store
      const redirectUrl = `${frontendUrl}/auth/callback?access_token=${accessToken}&refresh_token=${refreshToken}`;
      res.redirect(redirectUrl);
    } catch (error) {
      this.logger.error('Google OAuth callback failed', error);
      res.redirect(`${frontendUrl}/login?error=google_auth_failed`);
    }
  }
}
```

---

### Step 6｜GoogleOAuthModule

```typescript
// src/auth/google/google-oauth.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GoogleOAuthController } from './google-oauth.controller';
import { GoogleOAuthService } from './google-oauth.service';
import { GoogleStrategy } from '../strategies/google.strategy';
import { GoogleAuthGuard } from '../guards/google-auth.guard';
import { AuthCoreModule } from '../auth-core.module';
import { UserEntity } from '@/common/database/entities/user.entity';

@Module({
  imports: [
    AuthCoreModule,
    TypeOrmModule.forFeature([UserEntity]),
  ],
  controllers: [GoogleOAuthController],
  providers: [GoogleOAuthService, GoogleStrategy, GoogleAuthGuard],
})
export class GoogleOAuthModule {}
```

在 `app.module.ts` 加入 `GoogleOAuthModule`。

---

## 三種登入情境對照

| 情境 | 條件 | 處理方式 |
|------|------|---------|
| 新使用者 | email 和 google_id 都不在 DB | 建立新帳號（auth_provider: google，password_hash: null）|
| 本地帳號同 email | email 存在但 google_id 為 null | 綁定 google_id，auth_provider 改為 both |
| 已存在 Google 帳號 | google_id 在 DB | 直接登入，更新 avatar_url |

---

## 驗收檢查

| 步驟 | 方式 | 預期結果 |
|------|------|---------|
| 1 | 瀏覽器訪問 `GET /api/auth/google` | 重導向至 Google 授權頁 |
| 2 | Google 授權同意 | 重導向至 `FRONTEND_URL/auth/callback?access_token=...` |
| 3 | 新使用者情境 | DB 新增一筆 user（auth_provider: google）|
| 4 | 相同 email 的本地帳號 | DB 更新 google_id，auth_provider 改為 both |
| 5 | 已登入過的 Google 帳號 | 直接產生 token，不新增 user |
| 6 | Google 授權失敗 | 重導向至 `FRONTEND_URL/login?error=google_auth_failed` |

---

## 注意事項
- `GOOGLE_CALLBACK_URL` 必須與 Google Console 設定的 Redirect URI 完全一致（含協議、port）
- 正式環境換域名時，記得同步更新 Google Console 的 Redirect URI
- access_token 以 query string 傳遞有安全風險（可能洩漏於 server log）；進階作法改用 httpOnly cookie，但需前端配合調整
- `avatarUrl` 為 Google 大頭貼 URL，Google 可能定期更換，不建議存到本地


---

---
name: B-07-auth-service-users-module
description: 建立 Auth Service 的使用者模組，實作 GET /api/users/me、PATCH /api/users/me、DELETE /api/users/me 三支 API。包含暱稱更新、密碼更新（bcrypt）、軟刪除、revoke 所有 token。需在 B-04、B-05 完成後執行。
---

# B-07｜使用者模組

## 角色
後端工程師 B — Auth Service

## 輸入
- B-04 完成（JwtAuthGuard、TokenService）
- B-05 完成（AuthService）

## 輸出
- `GET /api/users/me` — 取得個人資料
- `PATCH /api/users/me` — 更新暱稱 / 密碼
- `DELETE /api/users/me` — 刪除帳號

---

## 目錄結構

```
src/
└── users/
    ├── users.module.ts
    ├── users.controller.ts
    ├── users.service.ts
    └── dto/
        ├── user-profile.dto.ts
        └── update-user.dto.ts
```

---

## 執行步驟

### Step 1｜DTO

```typescript
// src/users/dto/user-profile.dto.ts
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UserProfileResponseDto {
  @ApiProperty({ example: 'uuid-v4' })
  id: string;

  @ApiProperty({ example: 'user@example.com' })
  email: string;

  @ApiProperty({ example: '王小明' })
  nickname: string;

  @ApiPropertyOptional({ example: 'https://lh3.googleusercontent.com/...' })
  avatarUrl: string | null;

  @ApiProperty({ enum: ['local', 'google', 'both'] })
  authProvider: string;

  @ApiProperty({ example: '2025-01-01T00:00:00.000Z' })
  createdAt: string;
}
```

```typescript
// src/users/dto/update-user.dto.ts
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional, IsString, MinLength, MaxLength,
} from 'class-validator';
import { IsStrongPassword } from '@/common/validators/is-strong-password.validator';

export class UpdateUserDto {
  // 更新暱稱
  @ApiPropertyOptional({ example: '新暱稱' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(20)
  nickname?: string;

  // 更新密碼需提供舊密碼
  @ApiPropertyOptional({ example: 'OldPassword123' })
  @IsOptional()
  @IsString()
  currentPassword?: string;

  @ApiPropertyOptional({ example: 'NewPassword456' })
  @IsOptional()
  @IsString()
  @IsStrongPassword()
  newPassword?: string;
}
```

---

### Step 2｜UsersService

```typescript
// src/users/users.service.ts
import {
  Injectable, NotFoundException,
  UnauthorizedException, BadRequestException, Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { UserEntity, AuthProvider } from '@/common/database/entities/user.entity';
import { TokenService } from '@/auth/token/token.service';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(UserEntity)
    private userRepo: Repository<UserEntity>,
    private tokenService: TokenService,
  ) {}

  // ── 取得個人資料 ──
  async getProfile(userId: string) {
    const user = await this.userRepo.findOne({
      where: { id: userId, isActive: true },
    });
    if (!user) throw new NotFoundException('使用者不存在');

    return {
      id: user.id,
      email: user.email,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      authProvider: user.authProvider,
      createdAt: user.createdAt.toISOString(),
    };
  }

  // ── 更新個人資料 ──
  async updateProfile(userId: string, dto: UpdateUserDto) {
    const user = await this.userRepo.findOne({
      where: { id: userId, isActive: true },
    });
    if (!user) throw new NotFoundException('使用者不存在');

    // ── 更新暱稱 ──
    if (dto.nickname) {
      user.nickname = dto.nickname;
    }

    // ── 更新密碼 ──
    if (dto.newPassword) {
      // 需提供舊密碼
      if (!dto.currentPassword) {
        throw new BadRequestException('請提供目前的密碼');
      }

      // Google 帳號需先設定密碼（currentPassword 填任意值後設新密碼）
      if (user.authProvider === AuthProvider.GOOGLE && !user.passwordHash) {
        // 第一次設定密碼，不驗證舊密碼
        user.passwordHash = await bcrypt.hash(dto.newPassword, 10);
        user.authProvider = AuthProvider.BOTH;
      } else {
        // 一般帳號：驗證舊密碼
        if (!user.passwordHash) {
          throw new BadRequestException('帳號設定異常，請聯絡客服');
        }
        const isValid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
        if (!isValid) {
          throw new UnauthorizedException('目前密碼不正確');
        }
        user.passwordHash = await bcrypt.hash(dto.newPassword, 10);
      }
    }

    await this.userRepo.save(user);
    this.logger.log(`User profile updated: ${user.email}`);

    return {
      id: user.id,
      email: user.email,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      authProvider: user.authProvider,
      createdAt: user.createdAt.toISOString(),
    };
  }

  // ── 刪除帳號（軟刪除）──
  async deleteAccount(userId: string) {
    const user = await this.userRepo.findOne({
      where: { id: userId, isActive: true },
    });
    if (!user) throw new NotFoundException('使用者不存在');

    // 軟刪除：標記為不活躍
    user.isActive = false;
    await this.userRepo.save(user);

    // Revoke 所有 refresh token
    await this.tokenService.revokeAllUserTokens(userId);

    this.logger.log(`User account deleted: ${user.email}`);
  }
}
```

---

### Step 3｜UsersController

```typescript
// src/users/users.controller.ts
import {
  Controller, Get, Patch, Delete,
  Body, Request, UseGuards,
  HttpCode, HttpStatus,
} from '@nestjs/common';
import {
  ApiTags, ApiOperation, ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserProfileResponseDto } from './dto/user-profile.dto';
import { RequestUser } from '@/auth/interfaces/jwt-payload.interface';

@ApiTags('使用者')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)   // 所有路由都需要 JWT
@Controller('api/users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: '取得個人資料' })
  @ApiResponse({ status: 200, type: UserProfileResponseDto })
  @ApiResponse({ status: 401, description: '未登入' })
  getProfile(@Request() req: { user: RequestUser }) {
    return this.usersService.getProfile(req.user.userId);
  }

  @Patch('me')
  @ApiOperation({ summary: '更新個人資料', description: '更新暱稱或密碼，所有欄位皆為 optional。' })
  @ApiResponse({ status: 200, type: UserProfileResponseDto })
  @ApiResponse({ status: 400, description: '請提供目前的密碼' })
  @ApiResponse({ status: 401, description: '目前密碼不正確' })
  updateProfile(
    @Request() req: { user: RequestUser },
    @Body() dto: UpdateUserDto,
  ) {
    return this.usersService.updateProfile(req.user.userId, dto);
  }

  @Delete('me')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: '刪除帳號', description: '軟刪除，同時 revoke 所有 Refresh Token。' })
  @ApiResponse({ status: 204, description: '帳號刪除成功' })
  async deleteAccount(@Request() req: { user: RequestUser }) {
    await this.usersService.deleteAccount(req.user.userId);
  }
}
```

---

### Step 4｜UsersModule + 掛載

```typescript
// src/users/users.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { AuthCoreModule } from '@/auth/auth-core.module';
import { UserEntity } from '@/common/database/entities/user.entity';

@Module({
  imports: [
    AuthCoreModule,
    TypeOrmModule.forFeature([UserEntity]),
  ],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
```

在 `app.module.ts` 加入 `UsersModule`。

---

## 驗收檢查

| API | 測試案例 | 預期結果 |
|-----|---------|---------|
| `GET /api/users/me` | 有效 JWT | 200 + 個人資料 |
| `GET /api/users/me` | 無 JWT | 401 |
| `PATCH /api/users/me` | `{ nickname: "新名字" }` | 200 + 更新後資料 |
| `PATCH /api/users/me` | `{ newPassword: "New456", currentPassword: "Old123" }` | 舊密碼正確則 200 |
| `PATCH /api/users/me` | 舊密碼錯誤 | 401 |
| `DELETE /api/users/me` | 有效 JWT | 204，is_active = false |
| 刪除後登入 | 用已刪除帳號登入 | 401 |

---

## 注意事項
- `DELETE` 使用軟刪除（`is_active = false`），不直接從 DB 移除，保留審計記錄
- Google 帳號第一次設定密碼時，`auth_provider` 從 `google` 改為 `both`
- `updateProfile` 只更新有傳入的欄位（partial update），未傳入的欄位保持不變
- 刪除帳號後立即 revoke 所有 refresh token，防止已登入的裝置繼續使用


---

---
name: B-08-auth-service-watchlist-module
description: 建立 Auth Service 的自選股模組，實作 GET /api/watchlist、POST /api/watchlist、DELETE /api/watchlist/:stockId、PATCH /api/watchlist/:stockId 四支 API。包含重複加入防護、越權刪除防護、備註更新。需在 B-04 完成後執行。
---

# B-08｜自選股模組

## 角色
後端工程師 B — Auth Service

## 輸入
- B-04 完成（JwtAuthGuard）
- B-02 完成（WatchlistEntity）

## 輸出
- `GET /api/watchlist` — 取得自選股清單
- `POST /api/watchlist` — 新增自選股
- `DELETE /api/watchlist/:stockId` — 移除自選股
- `PATCH /api/watchlist/:stockId` — 更新備註

---

## 目錄結構

```
src/
└── watchlist/
    ├── watchlist.module.ts
    ├── watchlist.controller.ts
    ├── watchlist.service.ts
    └── dto/
        ├── watchlist-item.dto.ts
        ├── add-watchlist.dto.ts
        └── update-watchlist.dto.ts
```

---

## 執行步驟

### Step 1｜DTO

```typescript
// src/watchlist/dto/watchlist-item.dto.ts
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class WatchlistItemDto {
  @ApiProperty({ example: 'uuid-v4' })
  id: string;

  @ApiProperty({ example: '2330' })
  stockId: string;

  @ApiPropertyOptional({ example: '長期持有，關注 AI 相關動態' })
  note: string | null;

  @ApiProperty({ example: '2025-01-01T08:00:00.000Z' })
  addedAt: string;
}
```

```typescript
// src/watchlist/dto/add-watchlist.dto.ts
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, Length, IsOptional, MaxLength } from 'class-validator';

export class AddWatchlistDto {
  @ApiProperty({ example: '2330', description: '股票代號（4~6 碼）' })
  @IsString()
  @Length(4, 6, { message: '股票代號格式不正確' })
  stockId: string;

  @ApiPropertyOptional({ example: '長期持有', description: '備註（最多 200 字）' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}
```

```typescript
// src/watchlist/dto/update-watchlist.dto.ts
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateWatchlistDto {
  @ApiPropertyOptional({ example: '更新的備註', description: '傳入 null 可清除備註' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string | null;
}
```

---

### Step 2｜WatchlistService

```typescript
// src/watchlist/watchlist.service.ts
import {
  Injectable, ConflictException,
  NotFoundException, ForbiddenException, Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { WatchlistEntity } from '@/common/database/entities/watchlist.entity';
import { AddWatchlistDto } from './dto/add-watchlist.dto';
import { UpdateWatchlistDto } from './dto/update-watchlist.dto';

@Injectable()
export class WatchlistService {
  private readonly logger = new Logger(WatchlistService.name);

  constructor(
    @InjectRepository(WatchlistEntity)
    private watchlistRepo: Repository<WatchlistEntity>,
  ) {}

  // ── 取得自選股清單 ──
  async getWatchlist(userId: string) {
    const items = await this.watchlistRepo.find({
      where: { userId },
      order: { addedAt: 'DESC' },
    });

    return items.map((item) => ({
      id: item.id,
      stockId: item.stockId,
      note: item.note,
      addedAt: item.addedAt.toISOString(),
    }));
  }

  // ── 新增自選股 ──
  async addToWatchlist(userId: string, dto: AddWatchlistDto) {
    // 檢查是否已加入
    const existing = await this.watchlistRepo.findOne({
      where: { userId, stockId: dto.stockId },
    });

    if (existing) {
      throw new ConflictException(`${dto.stockId} 已在自選股清單中`);
    }

    const item = await this.watchlistRepo.save({
      userId,
      stockId: dto.stockId,
      note: dto.note ?? null,
    });

    this.logger.log(`User ${userId} added ${dto.stockId} to watchlist`);

    return {
      id: item.id,
      stockId: item.stockId,
      note: item.note,
      addedAt: item.addedAt.toISOString(),
    };
  }

  // ── 移除自選股 ──
  async removeFromWatchlist(userId: string, stockId: string) {
    const item = await this.watchlistRepo.findOne({
      where: { userId, stockId },
    });

    // 找不到：可能不存在或屬於其他使用者
    // 統一回傳 404（不透露是否存在）
    if (!item) {
      throw new NotFoundException(`${stockId} 不在自選股清單中`);
    }

    // 防越權：再次確認屬於當前使用者
    if (item.userId !== userId) {
      throw new ForbiddenException('無權限刪除此自選股');
    }

    await this.watchlistRepo.remove(item);
    this.logger.log(`User ${userId} removed ${stockId} from watchlist`);
  }

  // ── 更新備註 ──
  async updateNote(userId: string, stockId: string, dto: UpdateWatchlistDto) {
    const item = await this.watchlistRepo.findOne({
      where: { userId, stockId },
    });

    if (!item) {
      throw new NotFoundException(`${stockId} 不在自選股清單中`);
    }

    if (item.userId !== userId) {
      throw new ForbiddenException('無權限更新此自選股');
    }

    // note 可傳 null 清除備註
    item.note = dto.note !== undefined ? dto.note : item.note;
    await this.watchlistRepo.save(item);

    return {
      id: item.id,
      stockId: item.stockId,
      note: item.note,
      addedAt: item.addedAt.toISOString(),
    };
  }
}
```

---

### Step 3｜WatchlistController

```typescript
// src/watchlist/watchlist.controller.ts
import {
  Controller, Get, Post, Delete, Patch,
  Body, Param, Request, UseGuards,
  HttpCode, HttpStatus,
} from '@nestjs/common';
import {
  ApiTags, ApiOperation, ApiResponse,
  ApiBearerAuth, ApiParam,
} from '@nestjs/swagger';
import { WatchlistService } from './watchlist.service';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { AddWatchlistDto } from './dto/add-watchlist.dto';
import { UpdateWatchlistDto } from './dto/update-watchlist.dto';
import { WatchlistItemDto } from './dto/watchlist-item.dto';
import { RequestUser } from '@/auth/interfaces/jwt-payload.interface';

@ApiTags('自選股')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)   // 所有路由需登入
@Controller('api/watchlist')
export class WatchlistController {
  constructor(private readonly watchlistService: WatchlistService) {}

  @Get()
  @ApiOperation({ summary: '取得自選股清單' })
  @ApiResponse({ status: 200, type: [WatchlistItemDto] })
  getWatchlist(@Request() req: { user: RequestUser }) {
    return this.watchlistService.getWatchlist(req.user.userId);
  }

  @Post()
  @ApiOperation({ summary: '新增自選股' })
  @ApiResponse({ status: 201, type: WatchlistItemDto })
  @ApiResponse({ status: 409, description: '股票已在清單中' })
  addToWatchlist(
    @Request() req: { user: RequestUser },
    @Body() dto: AddWatchlistDto,
  ) {
    return this.watchlistService.addToWatchlist(req.user.userId, dto);
  }

  @Delete(':stockId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'stockId', example: '2330' })
  @ApiOperation({ summary: '移除自選股' })
  @ApiResponse({ status: 204, description: '移除成功' })
  @ApiResponse({ status: 404, description: '股票不在清單中' })
  async removeFromWatchlist(
    @Request() req: { user: RequestUser },
    @Param('stockId') stockId: string,
  ) {
    await this.watchlistService.removeFromWatchlist(req.user.userId, stockId);
  }

  @Patch(':stockId')
  @ApiParam({ name: 'stockId', example: '2330' })
  @ApiOperation({ summary: '更新自選股備註', description: '傳入 note: null 可清除備註。' })
  @ApiResponse({ status: 200, type: WatchlistItemDto })
  @ApiResponse({ status: 404, description: '股票不在清單中' })
  updateNote(
    @Request() req: { user: RequestUser },
    @Param('stockId') stockId: string,
    @Body() dto: UpdateWatchlistDto,
  ) {
    return this.watchlistService.updateNote(req.user.userId, stockId, dto);
  }
}
```

---

### Step 4｜WatchlistModule + 掛載

```typescript
// src/watchlist/watchlist.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WatchlistController } from './watchlist.controller';
import { WatchlistService } from './watchlist.service';
import { AuthCoreModule } from '@/auth/auth-core.module';
import { WatchlistEntity } from '@/common/database/entities/watchlist.entity';

@Module({
  imports: [
    AuthCoreModule,
    TypeOrmModule.forFeature([WatchlistEntity]),
  ],
  controllers: [WatchlistController],
  providers: [WatchlistService],
})
export class WatchlistModule {}
```

---

### Step 5｜完整 AppModule（所有 Auth 模組掛載完成）

```typescript
// src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from '@/common/database/database.module';
import { AuthCoreModule } from '@/auth/auth-core.module';
import { AuthModule } from '@/auth/auth.module';
import { GoogleOAuthModule } from '@/auth/google/google-oauth.module';
import { UsersModule } from '@/users/users.module';
import { WatchlistModule } from '@/watchlist/watchlist.module';
import { HealthController } from '@/common/health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    AuthCoreModule,
    AuthModule,
    GoogleOAuthModule,
    UsersModule,
    WatchlistModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
```

---

## 驗收檢查

| API | 測試案例 | 預期結果 |
|-----|---------|---------|
| `GET /api/watchlist` | 有效 JWT | 200 + 自選股陣列 |
| `POST /api/watchlist` | `{ stockId: "2330" }` | 201 + 新增項目 |
| `POST /api/watchlist` | 重複加入 2330 | 409 ConflictException |
| `DELETE /api/watchlist/2330` | 已加入的股票 | 204 |
| `DELETE /api/watchlist/9999` | 未加入的股票 | 404 |
| `PATCH /api/watchlist/2330` | `{ note: "新備註" }` | 200 + 更新後項目 |
| `PATCH /api/watchlist/2330` | `{ note: null }` | 200 + note 為 null |
| 未登入呼叫任何路由 | 無 JWT | 401 |

---

## Auth Service API 總覽（B-08 完成後）

| 模組 | API 數 | Swagger Tag |
|------|-------|------------|
| 認證 | 4 支 | 認證 |
| Google OAuth | 2 支 | Google OAuth |
| 使用者 | 3 支 | 使用者 |
| 自選股 | 4 支 | 自選股 |
| 健康檢查 | 1 支 | 系統 |
| **合計** | **14 支** | |

---

## 注意事項
- `WHERE userId = ? AND stockId = ?` 同時查詢，確保每個使用者的自選股是獨立隔離的
- 刪除時先查詢再比對 userId（雖然 WHERE 已含 userId，多一層檢查更安全）
- `note: null` 傳入可清除備註（UpdateWatchlistDto 的 `note` 允許 null）
- 自選股清單依 `addedAt DESC` 排序，最新加入的排最前面


---

---
name: C-01-crawler-service-init
description: 使用 Python + uv 初始化爬蟲服務專案骨架。當需要建立 crawler-service、設定 pyproject.toml 依賴、建立目錄結構、設定 .env、建立 Dockerfile 時使用此 skill。確保 uv run python main.py 可正常啟動。
---

# C-01｜Crawler Service 專案初始化

## 角色
後端工程師 C — Crawler Service

## 輸入
- 無（獨立服務）

## 輸出
- 可運行的 Python 3.12 爬蟲專案骨架
- `uv run python main.py` 可正常啟動

---

## 執行步驟

### Step 1｜初始化專案
```bash
uv init crawler-service
cd crawler-service
uv python pin 3.12
```

---

### Step 2｜pyproject.toml

```toml
[project]
name = "crawler-service"
version = "0.1.0"
description = "台股盤後資料爬蟲服務"
requires-python = ">=3.12"

dependencies = [
  # HTTP 客戶端
  "httpx[http2]>=0.27",
  # 排程
  "apscheduler>=3.10",
  # 資料庫 ORM
  "sqlalchemy[asyncio]>=2.0",
  "asyncpg>=0.29",
  "psycopg2-binary>=2.9",
  # 資料驗證
  "pydantic>=2.0",
  "pydantic-settings>=2.0",
  # 日誌
  "loguru>=0.7",
  # Redis
  "redis[asyncio]>=5.0",
  # 重試機制
  "tenacity>=8.0",
  # RSS 解析
  "feedparser>=6.0",
  # HTML 解析
  "beautifulsoup4>=4.12",
  "lxml>=5.0",
  # 進度條（回填腳本用）
  "tqdm>=4.66",
]

[dependency-groups]
dev = [
  "pytest>=8.0",
  "pytest-asyncio>=0.23",
  "ruff>=0.4",
]

[tool.ruff]
line-length = 100
target-version = "py312"

[tool.pytest.ini_options]
asyncio_mode = "auto"
```

---

### Step 3｜建立目錄結構

```bash
mkdir -p crawlers/base
mkdir -p crawlers/quote
mkdir -p crawlers/news
mkdir -p pipeline
mkdir -p scheduler
mkdir -p monitor
mkdir -p db
mkdir -p scripts
touch crawlers/__init__.py
touch crawlers/base/__init__.py
touch crawlers/quote/__init__.py
touch crawlers/news/__init__.py
touch pipeline/__init__.py
touch scheduler/__init__.py
touch monitor/__init__.py
touch db/__init__.py
```

完整結構：
```
crawler-service/
├── crawlers/
│   ├── base/
│   │   ├── __init__.py
│   │   ├── http_client.py
│   │   ├── base_crawler.py
│   │   └── base_news_crawler.py
│   ├── quote/
│   │   ├── twse_daily.py
│   │   ├── tpex_daily.py
│   │   ├── market_index.py
│   │   ├── institutional_twse.py
│   │   ├── institutional_tpex.py
│   │   ├── margin_twse.py
│   │   ├── margin_tpex.py
│   │   └── sector.py
│   └── news/
│       ├── mops.py
│       ├── cnyes.py
│       ├── yahoo.py
│       ├── moneydj.py
│       └── twse_announcement.py
├── pipeline/
│   ├── cleaner.py
│   ├── validator.py
│   ├── writer.py
│   └── redis_publisher.py
├── scheduler/
│   └── jobs.py
├── monitor/
│   ├── logger.py
│   └── alert.py
├── db/
│   ├── connection.py
│   ├── models.py
│   └── repository.py
├── scripts/
│   ├── backfill.py
│   └── backfill_history.py
├── config.py
├── main.py
└── Dockerfile
```

---

### Step 4｜config.py（設定管理）

```python
# config.py
from pydantic_settings import BaseSettings
from pydantic import Field


class Settings(BaseSettings):
    # 資料庫
    database_url: str = Field(..., env="DATABASE_URL")

    # Redis
    redis_url: str = Field("redis://localhost:6379", env="REDIS_URL")

    # 爬蟲設定
    retry_count: int = Field(3, env="RETRY_COUNT")
    retry_delay_seconds: int = Field(300, env="RETRY_DELAY")
    request_delay_min: float = Field(1.0, env="REQUEST_DELAY_MIN")
    request_delay_max: float = Field(3.0, env="REQUEST_DELAY_MAX")

    # 日誌
    log_level: str = Field("INFO", env="LOG_LEVEL")

    # 告警
    alert_email: str | None = Field(None, env="ALERT_EMAIL")
    slack_webhook_url: str | None = Field(None, env="SLACK_WEBHOOK_URL")
    alert_fail_threshold: int = Field(3, env="ALERT_FAIL_THRESHOLD")

    model_config = {"env_file": ".env", "case_sensitive": False}


settings = Settings()
```

---

### Step 5｜.env.example

```
# Database（stocks DB）
DATABASE_URL=postgresql+asyncpg://stocks_user:stocks_pass@localhost:5432/stocks_db

# Redis
REDIS_URL=redis://localhost:6379

# 爬蟲設定
RETRY_COUNT=3
RETRY_DELAY=300
REQUEST_DELAY_MIN=1.0
REQUEST_DELAY_MAX=3.0

# 日誌
LOG_LEVEL=INFO

# 告警（可選）
ALERT_EMAIL=admin@yourdomain.com
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...
ALERT_FAIL_THRESHOLD=3
```

---

### Step 6｜main.py（啟動進入點）

```python
# main.py
import asyncio
import signal
from loguru import logger
from config import settings
from monitor.logger import setup_logger
from scheduler.jobs import start_scheduler


async def main() -> None:
    setup_logger(settings.log_level)
    logger.info("Crawler Service starting...")

    scheduler = await start_scheduler()

    # 等待中斷訊號
    loop = asyncio.get_event_loop()
    stop_event = asyncio.Event()

    def _shutdown(sig: signal.Signals) -> None:
        logger.info(f"Received signal {sig.name}, shutting down...")
        scheduler.shutdown(wait=False)
        stop_event.set()

    for sig in (signal.SIGINT, signal.SIGTERM):
        loop.add_signal_handler(sig, _shutdown, sig)

    logger.info("Crawler Service running. Press Ctrl+C to stop.")
    await stop_event.wait()
    logger.info("Crawler Service stopped.")


if __name__ == "__main__":
    asyncio.run(main())
```

---

### Step 7｜Dockerfile

```dockerfile
FROM python:3.12-slim

# 安裝系統依賴
RUN apt-get update && apt-get install -y \
    gcc \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

# 安裝 uv
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv

# 設定工作目錄
WORKDIR /app

# 複製依賴設定
COPY pyproject.toml uv.lock* ./

# 安裝依賴（不安裝 dev 依賴）
RUN uv sync --frozen --no-dev

# 複製原始碼
COPY . .

# 非 root user 執行
RUN useradd -m -u 1000 crawler
USER crawler

# 啟動爬蟲服務
CMD ["uv", "run", "python", "main.py"]
```

---

## 驗收檢查

| 項目 | 指令 | 預期結果 |
|------|------|---------|
| 依賴安裝 | `uv sync` | 無錯誤 |
| 服務啟動 | `uv run python main.py` | 顯示 `Crawler Service running` |
| Lint | `uv run ruff check .` | 無錯誤 |
| 目錄結構 | `find . -name "*.py" -not -path "./.venv/*"` | 顯示所有 Python 檔案 |

---

## 注意事項
- `DATABASE_URL` 使用 `postgresql+asyncpg://` 前綴（SQLAlchemy async 用）
- `uv sync --frozen` 確保 CI/CD 與本地環境依賴完全一致
- 所有爬蟲使用 async，main.py 以 `asyncio.run()` 啟動
- 此 Agent 完成後，C-02 ~ C-10 才能開始


---

---
name: C-02-crawler-db-connection
description: 建立爬蟲服務的資料庫連線層，包含 SQLAlchemy async engine、session factory、所有 ORM Model、通用 bulk_upsert 方法。當需要連接 TimescaleDB、建立 stocks/daily_quotes/market_index 等 Model 時使用此 skill。需在 C-01 完成後執行。
---

# C-02｜資料庫連線層

## 角色
後端工程師 C — Crawler Service

## 輸入
- C-01 完成（專案骨架、config.py）
- stocks DB Schema 設計

## 輸出
- `db/connection.py` — async engine + session
- `db/models.py` — 所有 SQLAlchemy Model
- `db/repository.py` — 通用 bulk_upsert

---

## 執行步驟

### Step 1｜db/connection.py

```python
# db/connection.py
from contextlib import asynccontextmanager
from typing import AsyncIterator

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import NullPool

from config import settings

# 建立 async engine
engine = create_async_engine(
    settings.database_url,
    pool_pre_ping=True,      # 每次取得連線前 ping 確認存活
    pool_size=5,
    max_overflow=10,
    echo=False,              # True 可開啟 SQL log（開發用）
)

# Session factory
AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,  # commit 後不自動過期（避免 lazy load 問題）
)


@asynccontextmanager
async def get_session() -> AsyncIterator[AsyncSession]:
    """提供 async session 的 context manager"""
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


async def test_connection() -> bool:
    """測試 DB 連線是否正常"""
    from sqlalchemy import text
    try:
        async with get_session() as session:
            await session.execute(text("SELECT 1"))
        return True
    except Exception as e:
        from loguru import logger
        logger.error(f"DB connection failed: {e}")
        return False
```

---

### Step 2｜db/models.py

```python
# db/models.py
import enum
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    BigInteger, Boolean, Column, Date, DateTime,
    Enum, Integer, Numeric, String, Text, UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy.sql import func


class Base(DeclarativeBase):
    pass


# ── Enum 定義 ──

class MarketEnum(str, enum.Enum):
    TWSE = "TWSE"
    TPEX = "TPEX"


class NewsSourceEnum(str, enum.Enum):
    MOPS = "mops"
    CNYES = "cnyes"
    YAHOO = "yahoo"
    MONEYDJ = "moneydj"
    TWSE = "twse"


class NewsCategoryEnum(str, enum.Enum):
    MAJOR = "major_announcement"
    MARKET = "market_news"
    ANALYST = "analyst"
    OFFICIAL = "official"


class CrawlerStatusEnum(str, enum.Enum):
    SUCCESS = "success"
    FAILED = "failed"
    PARTIAL = "partial"


# ── Models ──

class StockModel(Base):
    __tablename__ = "stocks"

    id = Column(String(10), primary_key=True)
    name = Column(String(50), nullable=False)
    market = Column(Enum(MarketEnum), nullable=False)
    sector = Column(String(50), nullable=True)
    listing_date = Column(Date, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class DailyQuoteModel(Base):
    __tablename__ = "daily_quotes"
    __table_args__ = (
        UniqueConstraint("stock_id", "date", name="uq_daily_quotes_stock_date"),
    )

    date = Column(Date, primary_key=True)
    stock_id = Column(String(10), primary_key=True)
    open = Column(Numeric(12, 2), nullable=False)
    high = Column(Numeric(12, 2), nullable=False)
    low = Column(Numeric(12, 2), nullable=False)
    close = Column(Numeric(12, 2), nullable=False)
    volume = Column(BigInteger, nullable=False)
    value = Column(BigInteger, nullable=False)
    change = Column(Numeric(8, 2), nullable=True)
    change_pct = Column(Numeric(8, 2), nullable=True)
    transaction_count = Column(Integer, nullable=True)


class MarketIndexModel(Base):
    __tablename__ = "market_index"

    date = Column(Date, primary_key=True)
    taiex_close = Column(Numeric(12, 2), nullable=False)
    taiex_change = Column(Numeric(10, 2), nullable=False)
    taiex_change_pct = Column(Numeric(8, 2), nullable=False)
    total_volume = Column(BigInteger, nullable=False)
    total_value = Column(BigInteger, nullable=False)
    up_count = Column(Integer, nullable=False)
    down_count = Column(Integer, nullable=False)
    flat_count = Column(Integer, nullable=False)
    limit_up_count = Column(Integer, nullable=False)
    limit_down_count = Column(Integer, nullable=False)


class InstitutionalTradingModel(Base):
    __tablename__ = "institutional_trading"
    __table_args__ = (
        UniqueConstraint("stock_id", "date", name="uq_inst_stock_date"),
    )

    date = Column(Date, primary_key=True)
    stock_id = Column(String(10), primary_key=True)
    foreign_buy = Column(BigInteger, nullable=False)
    foreign_sell = Column(BigInteger, nullable=False)
    foreign_net = Column(BigInteger, nullable=False)
    trust_buy = Column(BigInteger, nullable=False)
    trust_sell = Column(BigInteger, nullable=False)
    trust_net = Column(BigInteger, nullable=False)
    dealer_buy = Column(BigInteger, nullable=False)
    dealer_sell = Column(BigInteger, nullable=False)
    dealer_net = Column(BigInteger, nullable=False)
    total_net = Column(BigInteger, nullable=False)


class MarginTradingModel(Base):
    __tablename__ = "margin_trading"
    __table_args__ = (
        UniqueConstraint("stock_id", "date", name="uq_margin_stock_date"),
    )

    date = Column(Date, primary_key=True)
    stock_id = Column(String(10), primary_key=True)
    margin_balance = Column(BigInteger, nullable=False)
    margin_change = Column(BigInteger, nullable=False)
    margin_limit = Column(BigInteger, nullable=False)
    short_balance = Column(BigInteger, nullable=False)
    short_change = Column(BigInteger, nullable=False)
    short_limit = Column(BigInteger, nullable=False)
    offset = Column(BigInteger, nullable=True)


class SectorPerformanceModel(Base):
    __tablename__ = "sector_performance"
    __table_args__ = (
        UniqueConstraint("sector_name", "date", name="uq_sector_date"),
    )

    date = Column(Date, primary_key=True)
    sector_name = Column(String(50), primary_key=True)
    index_value = Column(Numeric(12, 2), nullable=False)
    change = Column(Numeric(10, 2), nullable=False)
    change_pct = Column(Numeric(8, 2), nullable=False)
    volume = Column(BigInteger, nullable=True)
    value = Column(BigInteger, nullable=True)


class NewsModel(Base):
    __tablename__ = "news"

    id = Column(UUID(as_uuid=True), primary_key=True, server_default=func.gen_random_uuid())
    title = Column(String(500), nullable=False)
    summary = Column(Text, nullable=True)
    source = Column(Enum(NewsSourceEnum), nullable=False)
    url = Column(String(1000), unique=True, nullable=False)
    published_at = Column(DateTime(timezone=True), nullable=False)
    crawled_at = Column(DateTime(timezone=True), server_default=func.now())
    category = Column(Enum(NewsCategoryEnum), nullable=False)
    is_mops_permanent = Column(Boolean, default=False, nullable=False)


class NewsStockRelationModel(Base):
    __tablename__ = "news_stock_relations"

    news_id = Column(UUID(as_uuid=True), primary_key=True)
    stock_id = Column(String(10), primary_key=True)


class CrawlerLogModel(Base):
    __tablename__ = "crawler_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    crawler_name = Column(String(100), nullable=False)
    run_at = Column(DateTime(timezone=True), server_default=func.now())
    status = Column(Enum(CrawlerStatusEnum), nullable=False)
    records_count = Column(Integer, nullable=True)
    error_message = Column(Text, nullable=True)
    duration_ms = Column(Integer, nullable=True)
```

---

### Step 3｜db/repository.py

```python
# db/repository.py
from typing import Any
from loguru import logger
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.dialects.postgresql import insert


async def bulk_upsert(
    session: AsyncSession,
    table_class: Any,
    records: list[dict],
    conflict_keys: list[str],
    batch_size: int = 500,
) -> int:
    """
    通用 upsert：INSERT ... ON CONFLICT (...) DO UPDATE SET ...
    回傳成功寫入筆數
    """
    if not records:
        return 0

    table = table_class.__table__
    total = 0

    # 批次寫入
    for i in range(0, len(records), batch_size):
        batch = records[i : i + batch_size]

        stmt = insert(table).values(batch)

        # 取得非衝突欄位（排除 conflict_keys）
        update_cols = {
            col.name: stmt.excluded[col.name]
            for col in table.columns
            if col.name not in conflict_keys
        }

        stmt = stmt.on_conflict_do_update(
            index_elements=conflict_keys,
            set_=update_cols,
        )

        result = await session.execute(stmt)
        total += result.rowcount or len(batch)

    return total


async def bulk_insert_ignore(
    session: AsyncSession,
    table_class: Any,
    records: list[dict],
    conflict_key: str = "url",
    batch_size: int = 200,
) -> int:
    """
    新聞去重用：INSERT ... ON CONFLICT DO NOTHING
    """
    if not records:
        return 0

    table = table_class.__table__
    total = 0

    for i in range(0, len(records), batch_size):
        batch = records[i : i + batch_size]
        stmt = insert(table).values(batch).on_conflict_do_nothing(
            index_elements=[conflict_key]
        )
        result = await session.execute(stmt)
        total += result.rowcount or 0

    return total


async def get_existing_urls(
    session: AsyncSession,
    urls: list[str],
) -> set[str]:
    """查詢已存在的 news url（用於去重）"""
    if not urls:
        return set()

    result = await session.execute(
        text("SELECT url FROM news WHERE url = ANY(:urls)"),
        {"urls": urls},
    )
    return {row[0] for row in result.fetchall()}


async def get_all_stock_map(session: AsyncSession) -> dict[str, str]:
    """
    取得所有股票代號 → 名稱的對照表
    用於 StockMentionExtractor
    """
    result = await session.execute(
        text("SELECT id, name FROM stocks WHERE is_active = true")
    )
    return {row[0]: row[1] for row in result.fetchall()}


async def write_crawler_log(
    session: AsyncSession,
    crawler_name: str,
    status: str,
    records_count: int | None = None,
    error_message: str | None = None,
    duration_ms: int | None = None,
) -> None:
    """寫入爬蟲執行 log"""
    await session.execute(
        text("""
            INSERT INTO crawler_logs
                (crawler_name, status, records_count, error_message, duration_ms)
            VALUES
                (:crawler_name, :status, :records_count, :error_message, :duration_ms)
        """),
        {
            "crawler_name": crawler_name,
            "status": status,
            "records_count": records_count,
            "error_message": error_message,
            "duration_ms": duration_ms,
        },
    )
```

---

## 驗收檢查

| 項目 | 方式 | 預期結果 |
|------|------|---------|
| DB 連線 | `uv run python -c "import asyncio; from db.connection import test_connection; print(asyncio.run(test_connection()))"` | `True` |
| Model 匯入 | `from db.models import DailyQuoteModel` | 無錯誤 |
| bulk_upsert | 測試寫入 10 筆再重複寫 | 無重複，筆數正確 |
| bulk_insert_ignore | 重複 URL 不寫入 | rowcount = 0 |

---

## 注意事項
- `expire_on_commit=False` 避免 commit 後存取欄位需重新 query
- `bulk_upsert` 的 `conflict_keys` 必須對應 DB 的唯一索引欄位
- 新聞用 `bulk_insert_ignore`（URL 重複直接跳過），行情用 `bulk_upsert`（覆蓋更新）
- `get_session()` 使用 context manager，確保每次操作後 session 自動 close


---

---
name: C-03-crawler-base-classes
description: 建立爬蟲核心基礎類別，包含 HttpClient（httpx async）、BaseCrawler（retry/delay/log）、BaseNewsCrawler（fetch/parse/write 流程）。當需要建立可重用的爬蟲基底時使用此 skill。需在 C-01、C-02 完成後執行。
---

# C-03｜爬蟲核心基礎類別

## 角色
後端工程師 C — Crawler Service

## 輸入
- C-01 完成（專案骨架）
- C-02 完成（db/connection.py、db/repository.py）

## 輸出
- `crawlers/base/http_client.py` — async HTTP 客戶端
- `crawlers/base/base_crawler.py` — 爬蟲基底抽象類別
- `crawlers/base/base_news_crawler.py` — 新聞爬蟲基底

---

## 執行步驟

### Step 1｜crawlers/base/http_client.py

```python
# crawlers/base/http_client.py
import random
from typing import Any

import httpx
from loguru import logger

# 常用 User-Agent 列表（模擬真實瀏覽器）
USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:125.0) Gecko/20100101 Firefox/125.0",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_4_1) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Version/17.4.1 Safari/605.1.15",
]

BASE_HEADERS = {
    "Accept": "application/json, text/html, */*",
    "Accept-Language": "zh-TW,zh;q=0.9,en;q=0.8",
    "Accept-Encoding": "gzip, deflate, br",
    "Connection": "keep-alive",
}


class HttpClient:
    """
    httpx AsyncClient 封裝
    - 隨機 User-Agent
    - 統一 timeout
    - Connection pool
    - HTTP/2 支援
    """

    def __init__(
        self,
        timeout_connect: float = 10.0,
        timeout_read: float = 30.0,
        max_connections: int = 10,
    ) -> None:
        self._client: httpx.AsyncClient | None = None
        self._timeout = httpx.Timeout(
            connect=timeout_connect,
            read=timeout_read,
            write=10.0,
            pool=5.0,
        )
        self._limits = httpx.Limits(
            max_connections=max_connections,
            max_keepalive_connections=5,
        )

    async def __aenter__(self) -> "HttpClient":
        self._client = httpx.AsyncClient(
            timeout=self._timeout,
            limits=self._limits,
            http2=True,
            follow_redirects=True,
            headers={
                **BASE_HEADERS,
                "User-Agent": random.choice(USER_AGENTS),
            },
        )
        return self

    async def __aexit__(self, *_: Any) -> None:
        if self._client:
            await self._client.aclose()
            self._client = None

    async def get(
        self,
        url: str,
        params: dict | None = None,
        headers: dict | None = None,
        referer: str | None = None,
    ) -> httpx.Response:
        if not self._client:
            raise RuntimeError("HttpClient not initialized. Use async with.")

        req_headers: dict = {}
        if referer:
            req_headers["Referer"] = referer
        if headers:
            req_headers.update(headers)

        response = await self._client.get(url, params=params, headers=req_headers or None)
        response.raise_for_status()
        return response
```

---

### Step 2｜crawlers/base/base_crawler.py

```python
# crawlers/base/base_crawler.py
import asyncio
import random
import time
from abc import ABC, abstractmethod
from typing import Any

from loguru import logger
from tenacity import (
    retry,
    stop_after_attempt,
    wait_exponential,
    retry_if_exception_type,
    before_sleep_log,
)
import logging

from config import settings
from db.connection import get_session
from db.repository import write_crawler_log
from .http_client import HttpClient


class BaseCrawler(ABC):
    """
    所有爬蟲的抽象基底類別

    子類別必須實作：
    - crawl() → 執行爬取並回傳寫入筆數

    子類別可覆寫：
    - crawler_name → 爬蟲名稱（用於 log）
    - referer_url → HTTP Referer header
    """

    crawler_name: str = "BaseCrawler"
    referer_url: str | None = None

    def __init__(self) -> None:
        self._retry_count = settings.retry_count
        self._delay_min = settings.request_delay_min
        self._delay_max = settings.request_delay_max

    @abstractmethod
    async def crawl(self) -> int:
        """執行爬取，回傳成功寫入筆數"""
        ...

    async def run(self) -> None:
        """
        完整執行流程（含計時、log、retry）
        由排程器呼叫
        """
        start_time = time.monotonic()
        logger.info(f"[{self.crawler_name}] Starting...")

        try:
            count = await self._run_with_retry()
            duration_ms = int((time.monotonic() - start_time) * 1000)

            async with get_session() as session:
                await write_crawler_log(
                    session,
                    crawler_name=self.crawler_name,
                    status="success",
                    records_count=count,
                    duration_ms=duration_ms,
                )
            logger.success(f"[{self.crawler_name}] Done. {count} records in {duration_ms}ms")

        except Exception as e:
            duration_ms = int((time.monotonic() - start_time) * 1000)
            logger.error(f"[{self.crawler_name}] Failed: {e}")

            async with get_session() as session:
                await write_crawler_log(
                    session,
                    crawler_name=self.crawler_name,
                    status="failed",
                    error_message=str(e)[:1000],
                    duration_ms=duration_ms,
                )
            raise

    async def _run_with_retry(self) -> int:
        """帶 retry 的執行"""
        attempt = 0
        last_error: Exception | None = None

        while attempt < self._retry_count:
            try:
                return await self.crawl()
            except Exception as e:
                attempt += 1
                last_error = e
                if attempt < self._retry_count:
                    wait = min(60 * attempt, 300)  # 最多等 5 分鐘
                    logger.warning(
                        f"[{self.crawler_name}] Attempt {attempt} failed: {e}. "
                        f"Retrying in {wait}s..."
                    )
                    await asyncio.sleep(wait)

        raise last_error or RuntimeError(f"{self.crawler_name} failed after {self._retry_count} attempts")

    async def _random_delay(self) -> None:
        """請求間隨機延遲，避免對目標網站造成負擔"""
        delay = random.uniform(self._delay_min, self._delay_max)
        await asyncio.sleep(delay)

    async def _fetch_json(
        self,
        url: str,
        params: dict | None = None,
        headers: dict | None = None,
    ) -> Any:
        """通用 JSON 請求"""
        await self._random_delay()
        async with HttpClient() as client:
            response = await client.get(
                url,
                params=params,
                headers=headers,
                referer=self.referer_url,
            )
            return response.json()

    async def _fetch_text(
        self,
        url: str,
        params: dict | None = None,
    ) -> str:
        """通用 Text/HTML 請求"""
        await self._random_delay()
        async with HttpClient() as client:
            response = await client.get(url, params=params, referer=self.referer_url)
            return response.text
```

---

### Step 3｜crawlers/base/base_news_crawler.py

```python
# crawlers/base/base_news_crawler.py
from abc import abstractmethod
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

from loguru import logger

from db.connection import get_session
from db.models import NewsModel, NewsStockRelationModel, NewsCategoryEnum, NewsSourceEnum
from db.repository import bulk_insert_ignore, get_existing_urls
from .base_crawler import BaseCrawler


@dataclass
class NewsItem:
    """標準化新聞資料結構"""
    title: str
    url: str
    source: NewsSourceEnum
    category: NewsCategoryEnum
    published_at: datetime
    summary: str | None = None
    is_mops_permanent: bool = False
    related_stock_ids: list[str] = field(default_factory=list)


class BaseNewsCrawler(BaseCrawler):
    """
    新聞爬蟲基底類別

    子類別必須實作：
    - fetch_news_list() → 取得原始新聞列表
    - parse_news_item(raw) → 解析單則新聞為 NewsItem

    流程：fetch → parse → deduplicate → write
    """

    @abstractmethod
    async def fetch_news_list(self) -> list[Any]:
        """取得原始新聞列表（格式由各爬蟲定義）"""
        ...

    @abstractmethod
    async def parse_news_item(self, raw: Any) -> NewsItem | None:
        """
        解析單則新聞
        回傳 None 表示跳過此則
        """
        ...

    async def crawl(self) -> int:
        """
        新聞爬取主流程：
        1. fetch_news_list()
        2. parse 每一則
        3. 去重（查 DB 已存在 URL）
        4. 批次寫入 news + news_stock_relations
        """
        raw_list = await self.fetch_news_list()
        logger.debug(f"[{self.crawler_name}] Fetched {len(raw_list)} raw items")

        # Parse
        parsed: list[NewsItem] = []
        for raw in raw_list:
            try:
                item = await self.parse_news_item(raw)
                if item:
                    parsed.append(item)
            except Exception as e:
                logger.warning(f"[{self.crawler_name}] Parse error: {e}")
                continue

        if not parsed:
            return 0

        # 去重
        urls = [item.url for item in parsed]
        async with get_session() as session:
            existing_urls = await get_existing_urls(session, urls)

        new_items = [item for item in parsed if item.url not in existing_urls]
        logger.debug(
            f"[{self.crawler_name}] {len(parsed)} parsed, "
            f"{len(existing_urls)} existing, {len(new_items)} new"
        )

        if not new_items:
            return 0

        # 寫入
        count = await self._write_news(new_items)
        return count

    async def _write_news(self, items: list[NewsItem]) -> int:
        """批次寫入 news 與 news_stock_relations"""
        news_records = [
            {
                "title": item.title,
                "summary": item.summary,
                "source": item.source.value,
                "url": item.url,
                "published_at": item.published_at,
                "category": item.category.value,
                "is_mops_permanent": item.is_mops_permanent,
            }
            for item in items
        ]

        async with get_session() as session:
            # 寫入 news（URL 重複跳過）
            count = await bulk_insert_ignore(
                session, NewsModel, news_records, conflict_key="url"
            )

            # 查詢剛寫入的 news_id（依 URL）
            from sqlalchemy import text, select
            urls = [item.url for item in items]
            result = await session.execute(
                text("SELECT id, url FROM news WHERE url = ANY(:urls)"),
                {"urls": urls},
            )
            url_to_id = {row[1]: str(row[0]) for row in result.fetchall()}

            # 建立 news_stock_relations
            relations = []
            for item in items:
                news_id = url_to_id.get(item.url)
                if not news_id:
                    continue
                for stock_id in item.related_stock_ids:
                    relations.append({"news_id": news_id, "stock_id": stock_id})

            if relations:
                await bulk_insert_ignore(
                    session,
                    NewsStockRelationModel,
                    relations,
                    conflict_key="news_id",  # 複合主鍵，此為第一個
                )

        return count
```

---

## 驗收檢查

| 項目 | 方式 | 預期結果 |
|------|------|---------|
| HttpClient | `async with HttpClient() as c: r = await c.get("https://httpbin.org/get")` | 200 回應 |
| BaseCrawler | 繼承並實作 `crawl()`，呼叫 `run()` | log 顯示 start / done |
| retry 機制 | 讓 `crawl()` 拋出例外 | 重試 3 次後記錄 failed log |
| random delay | 連續呼叫 `_random_delay()` | 實際等待 1~3 秒 |
| BaseNewsCrawler | 繼承並實作兩個方法 | 新聞正確寫入 DB |

---

## 注意事項
- `HttpClient` 每次請求都隨機換 User-Agent（在 `__aenter__` 時設定）
- retry 採用遞增等待（1次失敗等60s，2次等120s，最多300s），避免雪崩
- `BaseNewsCrawler._write_news()` 在同一個 session 中完成 news + relations，確保原子性
- 新聞去重在應用層（Python set 比對），不依賴 DB exception 處理重複


---

---
name: C-04-crawler-data-pipeline
description: 建立爬蟲資料處理 Pipeline，包含 DataCleaner（型別轉換/民國年/千分位）、DataValidator（數值合理性驗證）、DataWriter（bulk_upsert）、RedisPublisher（通知 API 清快取）。需在 C-02、C-03 完成後執行。
---

# C-04｜資料處理 Pipeline

## 角色
後端工程師 C — Crawler Service

## 輸入
- C-02 完成（db/repository.py）
- C-03 完成（BaseCrawler）

## 輸出
- `pipeline/cleaner.py` — 資料清洗
- `pipeline/validator.py` — 資料驗證
- `pipeline/writer.py` — 寫入 DB
- `pipeline/redis_publisher.py` — 通知 API 清快取

---

## 執行步驟

### Step 1｜pipeline/cleaner.py

```python
# pipeline/cleaner.py
import re
from datetime import date, datetime
from decimal import Decimal, InvalidOperation


class DataCleaner:
    """
    台股盤後資料清洗工具
    處理 TWSE/TPEX API 回傳的特殊格式
    """

    @staticmethod
    def remove_commas(value: str) -> str:
        """移除千分位逗號：'45,213' → '45213'"""
        if not isinstance(value, str):
            return str(value)
        return value.replace(",", "")

    @staticmethod
    def parse_numeric(value: str | None) -> Decimal | None:
        """
        解析數值，處理特殊符號
        '--', '-', 'X', '', None → None
        '45213' → Decimal('45213')
        """
        if value is None:
            return None
        cleaned = DataCleaner.remove_commas(str(value).strip())
        if cleaned in ("--", "-", "X", "", "N/A", "―"):
            return None
        try:
            return Decimal(cleaned)
        except InvalidOperation:
            return None

    @staticmethod
    def parse_change(value: str | None) -> Decimal | None:
        """
        解析漲跌：'+10.50' → Decimal('10.50')
                   '-3.20'  → Decimal('-3.20')
                   '0.00'   → Decimal('0.00')
        """
        if value is None:
            return None
        cleaned = DataCleaner.remove_commas(str(value).strip())
        if cleaned in ("--", "-", "X", "", "0"):
            return Decimal("0")
        # 移除正號但保留負號
        cleaned = cleaned.lstrip("+")
        try:
            return Decimal(cleaned)
        except InvalidOperation:
            return None

    @staticmethod
    def parse_tw_date(value: str) -> date | None:
        """
        民國年轉西元年
        '113/01/15' → date(2025, 1, 15)
        '1130115'   → date(2025, 1, 15)
        """
        if not value:
            return None
        value = str(value).strip()

        # 格式：113/01/15
        m = re.match(r"^(\d{2,3})[/\-.](\d{1,2})[/\-.](\d{1,2})$", value)
        if m:
            year = int(m.group(1)) + 1911
            month = int(m.group(2))
            day = int(m.group(3))
            try:
                return date(year, month, day)
            except ValueError:
                return None

        # 格式：1130115（7碼）
        m = re.match(r"^(\d{3})(\d{2})(\d{2})$", value)
        if m:
            year = int(m.group(1)) + 1911
            month = int(m.group(2))
            day = int(m.group(3))
            try:
                return date(year, month, day)
            except ValueError:
                return None

        return None

    @staticmethod
    def parse_ad_date(value: str) -> date | None:
        """
        西元年日期解析
        '20250115', '2025/01/15', '2025-01-15' → date(2025, 1, 15)
        """
        if not value:
            return None
        value = str(value).strip()

        # 格式：20250115
        m = re.match(r"^(\d{4})(\d{2})(\d{2})$", value)
        if m:
            try:
                return date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
            except ValueError:
                return None

        # 格式：2025/01/15 或 2025-01-15
        m = re.match(r"^(\d{4})[/\-](\d{1,2})[/\-](\d{1,2})$", value)
        if m:
            try:
                return date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
            except ValueError:
                return None

        return None

    @staticmethod
    def normalize_stock_id(value: str) -> str:
        """
        標準化股票代號
        ' 2330 ' → '2330'
        """
        return str(value).strip()

    @staticmethod
    def parse_volume_in_thousand(value: str | None) -> int | None:
        """
        TWSE 成交量單位為「千股」，需乘以 1000
        '45,213' → 45213000
        """
        n = DataCleaner.parse_numeric(value)
        if n is None:
            return None
        return int(n * 1000)
```

---

### Step 2｜pipeline/validator.py

```python
# pipeline/validator.py
from decimal import Decimal
from loguru import logger


class DataValidator:
    """
    資料驗證器
    驗證失敗記錄 WARNING，不中斷整批資料
    """

    @staticmethod
    def validate_quote(data: dict, stock_id: str = "") -> bool:
        """
        驗證 K 線資料合理性
        high >= low, high >= open/close, volume > 0
        """
        prefix = f"[Quote {stock_id}]"
        try:
            high = Decimal(str(data.get("high", 0)))
            low = Decimal(str(data.get("low", 0)))
            open_ = Decimal(str(data.get("open", 0)))
            close = Decimal(str(data.get("close", 0)))
            volume = int(data.get("volume", 0))

            if high < low:
                logger.warning(f"{prefix} high({high}) < low({low})")
                return False
            if high < open_ or high < close:
                logger.warning(f"{prefix} high({high}) < open({open_}) or close({close})")
                return False
            if low > open_ or low > close:
                logger.warning(f"{prefix} low({low}) > open({open_}) or close({close})")
                return False
            if volume <= 0:
                logger.warning(f"{prefix} volume({volume}) <= 0")
                return False
            return True
        except Exception as e:
            logger.warning(f"{prefix} Validation error: {e}")
            return False

    @staticmethod
    def validate_institutional(data: dict, stock_id: str = "") -> bool:
        """
        驗證法人資料
        net = buy - sell
        """
        prefix = f"[Inst {stock_id}]"
        try:
            for prefix_key in ("foreign", "trust", "dealer"):
                buy = Decimal(str(data.get(f"{prefix_key}_buy", 0)))
                sell = Decimal(str(data.get(f"{prefix_key}_sell", 0)))
                net = Decimal(str(data.get(f"{prefix_key}_net", 0)))
                expected_net = buy - sell
                tolerance = Decimal("100")  # 允許小誤差（四捨五入）
                if abs(expected_net - net) > tolerance:
                    logger.warning(
                        f"{prefix} {prefix_key} net mismatch: "
                        f"buy({buy}) - sell({sell}) = {expected_net}, got {net}"
                    )
            return True  # 法人資料驗證失敗只警告，不拒絕
        except Exception as e:
            logger.warning(f"{prefix} Validation error: {e}")
            return True  # 保守策略：驗證出錯仍寫入

    @staticmethod
    def validate_date_not_future(d: object) -> bool:
        """驗證日期不是未來"""
        from datetime import date as Date
        if not isinstance(d, Date):
            return False
        today = Date.today()
        if d > today:
            logger.warning(f"Date {d} is in the future (today: {today})")
            return False
        return True

    @staticmethod
    def validate_price_positive(price: Decimal | None, label: str = "") -> bool:
        """驗證價格為正數"""
        if price is None or price <= 0:
            logger.warning(f"Invalid price {price} [{label}]")
            return False
        return True
```

---

### Step 3｜pipeline/writer.py

```python
# pipeline/writer.py
from loguru import logger
from db.connection import get_session
from db.models import (
    DailyQuoteModel,
    MarketIndexModel,
    InstitutionalTradingModel,
    MarginTradingModel,
    SectorPerformanceModel,
    StockModel,
)
from db.repository import bulk_upsert


class DataWriter:
    """統一資料寫入接口"""

    @staticmethod
    async def write_daily_quotes(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            count = await bulk_upsert(
                session,
                DailyQuoteModel,
                records,
                conflict_keys=["stock_id", "date"],
            )
        logger.debug(f"[Writer] daily_quotes: {count} records upserted")
        return count

    @staticmethod
    async def write_market_index(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            count = await bulk_upsert(
                session,
                MarketIndexModel,
                records,
                conflict_keys=["date"],
            )
        logger.debug(f"[Writer] market_index: {count} records upserted")
        return count

    @staticmethod
    async def write_institutional(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            count = await bulk_upsert(
                session,
                InstitutionalTradingModel,
                records,
                conflict_keys=["stock_id", "date"],
            )
        logger.debug(f"[Writer] institutional_trading: {count} records upserted")
        return count

    @staticmethod
    async def write_margin(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            count = await bulk_upsert(
                session,
                MarginTradingModel,
                records,
                conflict_keys=["stock_id", "date"],
            )
        logger.debug(f"[Writer] margin_trading: {count} records upserted")
        return count

    @staticmethod
    async def write_sector(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            count = await bulk_upsert(
                session,
                SectorPerformanceModel,
                records,
                conflict_keys=["sector_name", "date"],
            )
        logger.debug(f"[Writer] sector_performance: {count} records upserted")
        return count

    @staticmethod
    async def upsert_stocks(records: list[dict]) -> int:
        """新增未知股票（新上市/新上櫃）"""
        if not records:
            return 0
        async with get_session() as session:
            count = await bulk_upsert(
                session,
                StockModel,
                records,
                conflict_keys=["id"],
            )
        logger.debug(f"[Writer] stocks: {count} records upserted")
        return count
```

---

### Step 4｜pipeline/redis_publisher.py

```python
# pipeline/redis_publisher.py
import json
from datetime import date, datetime

import redis.asyncio as aioredis
from loguru import logger

from config import settings


class RedisPublisher:
    """
    爬蟲完成後通知 Stock API Service 清除對應快取
    Channel: crawler:done:{crawler_name}
    Message: { "crawler": "...", "date": "...", "count": ..., "timestamp": ... }
    """

    def __init__(self) -> None:
        self._redis: aioredis.Redis | None = None

    async def connect(self) -> None:
        self._redis = await aioredis.from_url(
            settings.redis_url,
            encoding="utf-8",
            decode_responses=True,
        )

    async def disconnect(self) -> None:
        if self._redis:
            await self._redis.aclose()

    async def publish_done(
        self,
        crawler_name: str,
        crawl_date: date | None = None,
        count: int = 0,
    ) -> None:
        if not self._redis:
            logger.warning("RedisPublisher not connected, skip publish")
            return

        channel = f"crawler:done:{crawler_name}"
        message = json.dumps({
            "crawler": crawler_name,
            "date": str(crawl_date or date.today()),
            "count": count,
            "timestamp": int(datetime.now().timestamp()),
        })

        try:
            await self._redis.publish(channel, message)
            logger.debug(f"[Redis] Published to {channel}: {message}")
        except Exception as e:
            # Redis 失敗不應影響爬蟲主流程
            logger.warning(f"[Redis] Publish failed: {e}")


# 全域 publisher 實例（由 main.py 初始化）
publisher = RedisPublisher()
```

---

### Step 5｜在 main.py 初始化 Redis Publisher

```python
# main.py（新增 publisher 初始化）
from pipeline.redis_publisher import publisher

async def main() -> None:
    setup_logger(settings.log_level)
    logger.info("Crawler Service starting...")

    # 初始化 Redis Publisher
    await publisher.connect()
    logger.info("Redis Publisher connected")

    scheduler = await start_scheduler()
    # ... 其餘同 C-01
```

---

## 驗收檢查

| 項目 | 測試方式 | 預期結果 |
|------|---------|---------|
| `parse_tw_date` | `parse_tw_date("113/01/15")` | `date(2025, 1, 15)` |
| `parse_numeric` | `parse_numeric("--")` | `None` |
| `parse_numeric` | `parse_numeric("45,213")` | `Decimal("45213")` |
| `parse_change` | `parse_change("+10.5")` | `Decimal("10.5")` |
| `validate_quote` | high < low | `False` + warning log |
| `write_daily_quotes` | 寫入 10 筆 | DB 新增 10 筆 |
| `publish_done` | 呼叫後查 Redis | channel 有訊息 |

---

## 注意事項
- `DataValidator` 驗證失敗只 warning，不拋出例外（不中斷整批資料）
- 法人資料允許小誤差（tolerance = 100），因為 TWSE 資料有四捨五入
- `RedisPublisher` 失敗不影響爬蟲主流程（try/except 保護）
- `parse_volume_in_thousand` 用於 TWSE 原始資料（單位為千股）


---

---
name: C-05-crawler-news-helpers
description: 建立新聞爬蟲輔助工具，包含 NewsDeduplicator（URL 去重）、StockMentionExtractor（從標題/內文解析股票代號）、NewsWriter（寫入 news + relations）。需在 C-02、C-03 完成後執行，與 C-04 可並行。
---

# C-05｜新聞輔助工具

## 角色
後端工程師 C — Crawler Service

## 輸入
- C-02 完成（db/connection.py、db/repository.py）
- C-03 完成（BaseNewsCrawler 的 NewsItem）

## 輸出
- `crawlers/news/deduplicator.py` — URL 去重
- `crawlers/news/stock_mention_extractor.py` — 股票代號解析
- `crawlers/news/writer.py` — 新聞寫入

---

## 執行步驟

### Step 1｜crawlers/news/deduplicator.py

```python
# crawlers/news/deduplicator.py
from loguru import logger
from db.connection import get_session
from db.repository import get_existing_urls


class NewsDeduplicator:
    """
    新聞去重工具
    查詢 DB 已存在的 URL，過濾出尚未寫入的新聞
    使用 bulk query 避免 N+1 問題
    """

    async def filter_new(self, items: list) -> list:
        """
        items: 任何有 .url 屬性的物件列表
        回傳：過濾掉已存在 URL 的新列表
        """
        if not items:
            return []

        urls = [item.url for item in items]

        async with get_session() as session:
            existing = await get_existing_urls(session, urls)

        new_items = [item for item in items if item.url not in existing]

        logger.debug(
            f"[Deduplicator] {len(items)} items, "
            f"{len(existing)} existing, "
            f"{len(new_items)} new"
        )
        return new_items

    async def is_new_url(self, url: str) -> bool:
        """檢查單一 URL 是否為新的"""
        async with get_session() as session:
            existing = await get_existing_urls(session, [url])
        return url not in existing
```

---

### Step 2｜crawlers/news/stock_mention_extractor.py

```python
# crawlers/news/stock_mention_extractor.py
import re
import time
from loguru import logger
from db.connection import get_session
from db.repository import get_all_stock_map


class StockMentionExtractor:
    """
    從新聞標題/內文中解析提到的股票代號

    策略：
    1. 正則匹配四碼/五碼數字（台股代號格式）
    2. 比對股票名稱關鍵字（例：台積電 → 2330）

    快取：每 24 小時從 DB 刷新股票對照表
    """

    CACHE_TTL = 86400  # 24 小時（秒）
    STOCK_ID_PATTERN = re.compile(r"\b([0-9]{4,6})\b")

    def __init__(self) -> None:
        self._id_to_name: dict[str, str] = {}  # stock_id → name
        self._name_to_id: dict[str, str] = {}  # keyword → stock_id
        self._loaded_at: float = 0.0

    async def _ensure_loaded(self) -> None:
        """確認對照表已載入且未過期"""
        now = time.monotonic()
        if now - self._loaded_at < self.CACHE_TTL and self._id_to_name:
            return

        async with get_session() as session:
            self._id_to_name = await get_all_stock_map(session)

        # 建立名稱 → 代號的反向映射
        self._name_to_id = {}
        for stock_id, name in self._id_to_name.items():
            # 完整名稱
            self._name_to_id[name] = stock_id
            # 去除後綴（股份有限公司、科技等）
            short = self._shorten_name(name)
            if short and short != name:
                self._name_to_id[short] = stock_id

        self._loaded_at = now
        logger.debug(f"[StockMentionExtractor] Loaded {len(self._id_to_name)} stocks")

    def _shorten_name(self, name: str) -> str:
        """移除常見後綴，取得簡短名稱"""
        suffixes = ["股份有限公司", "有限公司", "科技", "控股", "集團", "國際"]
        result = name
        for suffix in suffixes:
            result = result.replace(suffix, "")
        return result.strip()

    async def extract(self, text: str) -> list[str]:
        """
        從文字中解析股票代號
        回傳：去重後的 stock_id 列表
        """
        if not text:
            return []

        await self._ensure_loaded()
        found: set[str] = set()

        # 1. 正則匹配數字代號（如 2330、00878）
        for match in self.STOCK_ID_PATTERN.finditer(text):
            code = match.group(1)
            if code in self._id_to_name:
                found.add(code)

        # 2. 股票名稱關鍵字匹配
        for keyword, stock_id in self._name_to_id.items():
            if len(keyword) >= 2 and keyword in text:  # 至少 2 字元避免誤判
                found.add(stock_id)

        return list(found)

    async def force_refresh(self) -> None:
        """強制刷新快取（新上市股票時使用）"""
        self._loaded_at = 0.0
        await self._ensure_loaded()


# 全域 extractor 實例
extractor = StockMentionExtractor()
```

---

### Step 3｜crawlers/news/writer.py

```python
# crawlers/news/writer.py
import uuid
from loguru import logger
from sqlalchemy import text

from db.connection import get_session
from db.models import NewsModel, NewsStockRelationModel
from db.repository import bulk_insert_ignore


class NewsWriter:
    """
    新聞寫入工具
    寫入 news 表 + news_stock_relations 表
    使用 INSERT ... ON CONFLICT DO NOTHING 避免重複
    所有操作在同一個 transaction 內完成
    """

    async def write(
        self,
        news_record: dict,
        stock_ids: list[str],
    ) -> bool:
        """
        寫入單則新聞

        Args:
            news_record: 新聞資料 dict（含 title, url, source 等）
            stock_ids: 相關股票代號列表

        Returns:
            True 表示新寫入，False 表示 URL 已存在（跳過）
        """
        async with get_session() as session:
            # 寫入 news（URL 重複則跳過）
            result = await bulk_insert_ignore(
                session,
                NewsModel,
                [news_record],
                conflict_key="url",
            )

            if result == 0:
                # URL 已存在，查詢現有 news_id
                row = await session.execute(
                    text("SELECT id FROM news WHERE url = :url"),
                    {"url": news_record["url"]},
                )
                existing = row.fetchone()
                if not existing:
                    return False
                news_id = str(existing[0])
                is_new = False
            else:
                # 取得剛寫入的 news_id
                row = await session.execute(
                    text("SELECT id FROM news WHERE url = :url"),
                    {"url": news_record["url"]},
                )
                existing = row.fetchone()
                if not existing:
                    return False
                news_id = str(existing[0])
                is_new = True

            # 寫入 news_stock_relations（跳過已存在的）
            if stock_ids:
                relations = [
                    {"news_id": news_id, "stock_id": sid}
                    for sid in stock_ids
                ]
                await bulk_insert_ignore(
                    session,
                    NewsStockRelationModel,
                    relations,
                    conflict_key="news_id",
                )

        return is_new

    async def write_batch(
        self,
        news_records: list[dict],
        stock_ids_map: dict[str, list[str]],  # url → stock_ids
    ) -> int:
        """
        批次寫入新聞

        Args:
            news_records: 新聞列表
            stock_ids_map: url → 相關股票代號 mapping

        Returns:
            實際新寫入筆數
        """
        if not news_records:
            return 0

        async with get_session() as session:
            # 批次寫入 news
            count = await bulk_insert_ignore(
                session,
                NewsModel,
                news_records,
                conflict_key="url",
            )

            # 查詢所有相關 news 的 id（含已存在的）
            urls = [r["url"] for r in news_records]
            result = await session.execute(
                text("SELECT id, url FROM news WHERE url = ANY(:urls)"),
                {"urls": urls},
            )
            url_to_id = {row[1]: str(row[0]) for row in result.fetchall()}

            # 建立 relations
            relations: list[dict] = []
            for url, news_id in url_to_id.items():
                for sid in stock_ids_map.get(url, []):
                    relations.append({"news_id": news_id, "stock_id": sid})

            if relations:
                # 去重（同一 news_id + stock_id 可能重複）
                seen: set[tuple] = set()
                unique_relations = []
                for r in relations:
                    key = (r["news_id"], r["stock_id"])
                    if key not in seen:
                        seen.add(key)
                        unique_relations.append(r)

                await bulk_insert_ignore(
                    session,
                    NewsStockRelationModel,
                    unique_relations,
                    conflict_key="news_id",
                )

        logger.debug(f"[NewsWriter] {count} news written, {len(relations)} relations")
        return count


# 全域 writer 實例
news_writer = NewsWriter()
```

---

## 驗收檢查

| 項目 | 測試方式 | 預期結果 |
|------|---------|---------|
| Deduplicator | 傳入 5 筆，其中 2 筆 URL 已在 DB | 回傳 3 筆 |
| Extractor 數字匹配 | `extract("台積電(2330)上漲")` | 包含 `'2330'` |
| Extractor 名稱匹配 | `extract("台積電獲利創新高")` | 包含 `'2330'` |
| Extractor 快取 | 連續呼叫不重複查 DB | 第二次不觸發 DB query |
| NewsWriter 單筆 | 寫入新 URL | `True`，DB 新增一筆 |
| NewsWriter 重複 | 寫入已存在 URL | `False`，DB 無重複 |
| NewsWriter 批次 | 寫入 10 筆含 3 重複 | 7 筆新增 |

---

## 注意事項
- `StockMentionExtractor` 的名稱關鍵字至少 2 字元，避免單字誤判（如「鴻」）
- `force_refresh()` 在偵測到新上市股票時呼叫，確保對照表及時更新
- `NewsWriter.write_batch()` 效能遠優於逐筆 `write()`，新聞爬蟲優先使用批次版本
- relations 去重使用 set，避免同一則新聞提到同一股票多次


---

---
name: C-06-crawler-quote-crawlers
description: 建立所有行情類爬蟲，包含 TWSEDailyQuote、TPEXDailyQuote、MarketIndex、InstitutionalTWSE/TPEX、MarginTWSE/TPEX、Sector 共 8 支爬蟲。當需要從 TWSE/TPEX API 爬取每日收盤資料時使用此 skill。需在 C-03、C-04 完成後執行。
---

# C-06｜行情類爬蟲

## 角色
後端工程師 C — Crawler Service

## 輸入
- C-03 完成（BaseCrawler、HttpClient）
- C-04 完成（DataCleaner、DataValidator、DataWriter、RedisPublisher）

## 輸出
- 8 支行情爬蟲（皆可獨立執行）

---

## Step 1｜crawlers/quote/market_index.py

```python
# crawlers/quote/market_index.py
from datetime import date, datetime
from loguru import logger
from crawlers.base.base_crawler import BaseCrawler
from pipeline.cleaner import DataCleaner
from pipeline.writer import DataWriter
from pipeline.redis_publisher import publisher


class MarketIndexCrawler(BaseCrawler):
    """
    大盤加權指數爬蟲
    資料來源：TWSE 大盤統計
    每日 14:35 執行
    """

    crawler_name = "MarketIndexCrawler"
    referer_url = "https://www.twse.com.tw/"
    BASE_URL = "https://www.twse.com.tw/rwd/zh/afterTrading/STOCK_DAY_ALL"

    async def crawl(self) -> int:
        today = date.today().strftime("%Y%m%d")
        data = await self._fetch_json(
            "https://www.twse.com.tw/rwd/zh/afterTrading/MI_INDEX",
            params={"date": today, "type": "MS"},
        )

        if data.get("stat") != "OK":
            logger.warning(f"[{self.crawler_name}] stat not OK: {data.get('stat')}")
            return 0

        # 解析大盤指數（找 TAIEX 那一行）
        tables = data.get("tables", [])
        record = self._parse_taiex(tables)

        if not record:
            logger.warning(f"[{self.crawler_name}] TAIEX row not found")
            return 0

        count = await DataWriter.write_market_index([record])
        await publisher.publish_done(self.crawler_name, date.today(), count)
        return count

    def _parse_taiex(self, tables: list) -> dict | None:
        """從 tables 中找到加權指數那一行"""
        for table in tables:
            fields = table.get("fields", [])
            data = table.get("data", [])
            if not data:
                continue
            for row in data:
                # 找加權指數行
                if len(row) >= 4 and "加權" in str(row[0]):
                    try:
                        return {
                            "date": date.today(),
                            "taiex_close": DataCleaner.parse_numeric(row[1]),
                            "taiex_change": DataCleaner.parse_change(row[2]),
                            "taiex_change_pct": DataCleaner.parse_change(row[3]),
                            "total_volume": DataCleaner.parse_numeric(row[4]) if len(row) > 4 else 0,
                            "total_value": DataCleaner.parse_numeric(row[5]) if len(row) > 5 else 0,
                            "up_count": 0,
                            "down_count": 0,
                            "flat_count": 0,
                            "limit_up_count": 0,
                            "limit_down_count": 0,
                        }
                    except (IndexError, Exception) as e:
                        logger.warning(f"Parse TAIEX row error: {e}")
        return None
```

---

## Step 2｜crawlers/quote/twse_daily.py

```python
# crawlers/quote/twse_daily.py
from datetime import date
from loguru import logger
from crawlers.base.base_crawler import BaseCrawler
from pipeline.cleaner import DataCleaner
from pipeline.validator import DataValidator
from pipeline.writer import DataWriter
from pipeline.redis_publisher import publisher


class TWSEDailyQuoteCrawler(BaseCrawler):
    """
    上市每日收盤行情爬蟲
    資料來源：TWSE MI_INDEX
    每日 14:40 執行
    """

    crawler_name = "TWSEDailyQuoteCrawler"
    referer_url = "https://www.twse.com.tw/"
    BASE_URL = "https://www.twse.com.tw/rwd/zh/afterTrading/MI_INDEX"

    # 非股票資料的識別關鍵字（過濾用）
    SKIP_KEYWORDS = ["合計", "小計", "ETF", "指數", "基金"]

    async def crawl(self) -> int:
        today = date.today().strftime("%Y%m%d")
        data = await self._fetch_json(
            self.BASE_URL,
            params={"date": today, "type": "ALLBUT0999"},
        )

        if data.get("stat") != "OK":
            logger.warning(f"[{self.crawler_name}] stat={data.get('stat')}")
            return 0

        records = []
        stocks_to_upsert = []

        for table in data.get("tables", []):
            for row in table.get("data", []):
                record = self._parse_row(row, date.today())
                if record:
                    records.append(record)
                    # 同步更新 stocks 表
                    if record.get("_stock_name"):
                        stocks_to_upsert.append({
                            "id": record["stock_id"],
                            "name": record.pop("_stock_name"),
                            "market": "TWSE",
                            "is_active": True,
                        })

        # 寫入 daily_quotes
        count = await DataWriter.write_daily_quotes(records)
        # 更新 stocks 表（新上市股票）
        if stocks_to_upsert:
            await DataWriter.upsert_stocks(stocks_to_upsert)

        await publisher.publish_done(self.crawler_name, date.today(), count)
        logger.info(f"[{self.crawler_name}] {count} quotes written")
        return count

    def _parse_row(self, row: list, trade_date: date) -> dict | None:
        """
        解析單筆行情資料
        TWSE MI_INDEX 欄位順序：
        [0]代號 [1]名稱 [2]成交股數 [3]成交筆數 [4]成交金額
        [5]開盤價 [6]最高價 [7]最低價 [8]收盤價 [9]漲跌(+/-) [10]漲跌價差
        """
        if len(row) < 11:
            return None

        stock_id = DataCleaner.normalize_stock_id(str(row[0]))
        stock_name = str(row[1]).strip()

        # 過濾非股票行
        if not stock_id.isdigit():
            return None
        for kw in self.SKIP_KEYWORDS:
            if kw in stock_name:
                return None

        open_ = DataCleaner.parse_numeric(row[5])
        high = DataCleaner.parse_numeric(row[6])
        low = DataCleaner.parse_numeric(row[7])
        close = DataCleaner.parse_numeric(row[8])
        volume_raw = DataCleaner.parse_numeric(row[2])

        # 基本驗證
        if any(v is None for v in [open_, high, low, close]):
            return None
        if not DataValidator.validate_quote(
            {"open": open_, "high": high, "low": low, "close": close, "volume": 1},
            stock_id=stock_id,
        ):
            return None

        # 漲跌：row[9] 為 +/- 符號，row[10] 為數值
        sign = str(row[9]).strip()
        change_val = DataCleaner.parse_change(row[10])
        if change_val is not None and sign == "-":
            change_val = -abs(change_val)

        # 計算漲跌幅
        prev_close = close - (change_val or 0)
        change_pct = (change_val / prev_close * 100) if prev_close and change_val else None

        return {
            "date": trade_date,
            "stock_id": stock_id,
            "open": open_,
            "high": high,
            "low": low,
            "close": close,
            "volume": int(volume_raw or 0),
            "value": int(DataCleaner.parse_numeric(row[4]) or 0),
            "change": change_val,
            "change_pct": round(float(change_pct), 2) if change_pct else None,
            "transaction_count": int(DataCleaner.parse_numeric(row[3]) or 0),
            "_stock_name": stock_name,  # 暫存，寫入前 pop
        }
```

---

## Step 3｜crawlers/quote/institutional_twse.py

```python
# crawlers/quote/institutional_twse.py
from datetime import date
from loguru import logger
from crawlers.base.base_crawler import BaseCrawler
from pipeline.cleaner import DataCleaner
from pipeline.writer import DataWriter
from pipeline.redis_publisher import publisher


class InstitutionalCrawler(BaseCrawler):
    """
    上市三大法人買賣超爬蟲
    資料來源：TWSE T86
    每日 15:30 執行
    """

    crawler_name = "InstitutionalCrawler"
    referer_url = "https://www.twse.com.tw/"
    BASE_URL = "https://www.twse.com.tw/rwd/zh/fund/T86"

    async def crawl(self) -> int:
        today = date.today().strftime("%Y%m%d")
        data = await self._fetch_json(
            self.BASE_URL,
            params={"date": today, "selectType": "ALLBUT0999"},
        )

        if data.get("stat") != "OK":
            logger.warning(f"[{self.crawler_name}] stat={data.get('stat')}")
            return 0

        records = []
        for row in data.get("data", []):
            record = self._parse_row(row, date.today())
            if record:
                records.append(record)

        count = await DataWriter.write_institutional(records)
        await publisher.publish_done(self.crawler_name, date.today(), count)
        logger.info(f"[{self.crawler_name}] {count} records written")
        return count

    def _parse_row(self, row: list, trade_date: date) -> dict | None:
        """
        欄位：[0]代號 [1]名稱
        [2]外資買 [3]外資賣 [4]外資淨
        [5]投信買 [6]投信賣 [7]投信淨
        [8]自營買 [9]自營賣 [10]自營淨
        [11]三大合計
        """
        if len(row) < 12:
            return None

        stock_id = DataCleaner.normalize_stock_id(str(row[0]))
        if not stock_id.isdigit():
            return None

        def to_int(v: str) -> int:
            n = DataCleaner.parse_numeric(v)
            return int(n * 1000) if n else 0  # TWSE 單位為千元

        foreign_buy = to_int(row[2])
        foreign_sell = to_int(row[3])
        trust_buy = to_int(row[5])
        trust_sell = to_int(row[6])
        dealer_buy = to_int(row[8])
        dealer_sell = to_int(row[9])

        return {
            "date": trade_date,
            "stock_id": stock_id,
            "foreign_buy": foreign_buy,
            "foreign_sell": foreign_sell,
            "foreign_net": foreign_buy - foreign_sell,
            "trust_buy": trust_buy,
            "trust_sell": trust_sell,
            "trust_net": trust_buy - trust_sell,
            "dealer_buy": dealer_buy,
            "dealer_sell": dealer_sell,
            "dealer_net": dealer_buy - dealer_sell,
            "total_net": (foreign_buy - foreign_sell) + (trust_buy - trust_sell) + (dealer_buy - dealer_sell),
        }
```

---

## Step 4｜crawlers/quote/margin_twse.py

```python
# crawlers/quote/margin_twse.py
from datetime import date
from loguru import logger
from crawlers.base.base_crawler import BaseCrawler
from pipeline.cleaner import DataCleaner
from pipeline.writer import DataWriter
from pipeline.redis_publisher import publisher


class MarginTradingCrawler(BaseCrawler):
    """
    上市融資融券爬蟲
    資料來源：TWSE MI_MARGN
    每日 16:00 執行
    """

    crawler_name = "MarginTradingCrawler"
    referer_url = "https://www.twse.com.tw/"
    BASE_URL = "https://www.twse.com.tw/rwd/zh/marginTrading/MI_MARGN"

    async def crawl(self) -> int:
        today = date.today().strftime("%Y%m%d")
        data = await self._fetch_json(
            self.BASE_URL,
            params={"date": today, "selectType": "MS"},
        )

        if data.get("stat") != "OK":
            logger.warning(f"[{self.crawler_name}] stat={data.get('stat')}")
            return 0

        records = []
        for table in data.get("tables", []):
            for row in table.get("data", []):
                record = self._parse_row(row, date.today())
                if record:
                    records.append(record)

        count = await DataWriter.write_margin(records)
        await publisher.publish_done(self.crawler_name, date.today(), count)
        logger.info(f"[{self.crawler_name}] {count} records written")
        return count

    def _parse_row(self, row: list, trade_date: date) -> dict | None:
        """
        欄位：[0]代號 [1]名稱
        [2]融資買進 [3]融資賣出 [4]融資現償 [5]融資餘額 [6]融資限額
        [7]融券賣出 [8]融券買進 [9]融券現償 [10]融券餘額 [11]融券限額
        [12]資券互抵
        """
        if len(row) < 13:
            return None

        stock_id = DataCleaner.normalize_stock_id(str(row[0]))
        if not stock_id.isdigit():
            return None

        def to_int(v: str) -> int:
            n = DataCleaner.parse_numeric(v)
            return int(n) if n else 0

        margin_balance = to_int(row[5])
        margin_prev = margin_balance - (to_int(row[2]) - to_int(row[3]) - to_int(row[4]))
        short_balance = to_int(row[10])
        short_prev = short_balance - (to_int(row[7]) - to_int(row[8]) - to_int(row[9]))

        return {
            "date": trade_date,
            "stock_id": stock_id,
            "margin_balance": margin_balance,
            "margin_change": margin_balance - margin_prev,
            "margin_limit": to_int(row[6]),
            "short_balance": short_balance,
            "short_change": short_balance - short_prev,
            "short_limit": to_int(row[11]),
            "offset": to_int(row[12]),
        }
```

---

## Step 5｜其餘爬蟲（骨架）

以下爬蟲結構與上方相同，主要差異在資料來源 URL 與解析邏輯：

```python
# crawlers/quote/tpex_daily.py
class TPEXDailyQuoteCrawler(BaseCrawler):
    crawler_name = "TPEXDailyQuoteCrawler"
    # URL: https://www.tpex.org.tw/web/stock/aftertrading/otc_quotes_no1430/stk_wn1430_result.php
    # 民國年日期格式（需用 DataCleaner.parse_tw_date）


# crawlers/quote/institutional_tpex.py
class InstitutionalTPEXCrawler(BaseCrawler):
    crawler_name = "InstitutionalTPEXCrawler"
    # URL: https://www.tpex.org.tw/web/stock/3insti/daily_trade/3itrade_print.php


# crawlers/quote/margin_tpex.py
class MarginTradingTPEXCrawler(BaseCrawler):
    crawler_name = "MarginTradingTPEXCrawler"
    # URL: https://www.tpex.org.tw/web/stock/margin_trading/margin_balance/margin_bal_result.php


# crawlers/quote/sector.py
class SectorCrawler(BaseCrawler):
    crawler_name = "SectorCrawler"
    # URL: https://www.twse.com.tw/rwd/zh/afterTrading/MI_INDEX（type=IND）
```

---

## 驗收檢查

| 爬蟲 | 測試方式 | 預期結果 |
|------|---------|---------|
| `MarketIndexCrawler` | `await crawler.run()` | DB market_index 新增一筆 |
| `TWSEDailyQuoteCrawler` | `await crawler.run()` | DB daily_quotes 新增 900+ 筆 |
| `InstitutionalCrawler` | `await crawler.run()` | DB institutional_trading 新增 900+ 筆 |
| `MarginTradingCrawler` | `await crawler.run()` | DB margin_trading 新增 900+ 筆 |
| 重複執行 | 執行兩次同一爬蟲 | 第二次 upsert，筆數不增加 |
| Redis 通知 | 執行後查 Redis | 對應 channel 有訊息 |

---

## 注意事項
- TWSE 法人資料單位為「千元」，寫入 DB 前需乘以 1000
- 融資融券「增減」需計算：今日餘額 - 前日餘額（TWSE 不直接提供增減值）
- TPEX 日期格式為民國年，需用 `DataCleaner.parse_tw_date()` 轉換
- 爬蟲失敗時由 `BaseCrawler.run()` 記錄 crawler_logs，不需各爬蟲自行處理


---

---
name: C-07-crawler-news-crawlers
description: 建立所有新聞類爬蟲，包含 MOPSNewsCrawler、CnyesNewsCrawler、YahooFinanceNewsCrawler、MoneyDJNewsCrawler、TWSeAnnouncementCrawler 共 5 支。當需要爬取 MOPS 重大訊息、鉅亨網 RSS、Yahoo 股市新聞時使用此 skill。需在 C-03、C-05 完成後執行。
---

# C-07｜新聞類爬蟲

## 角色
後端工程師 C — Crawler Service

## 輸入
- C-03 完成（BaseNewsCrawler、HttpClient）
- C-05 完成（StockMentionExtractor、NewsWriter）

## 輸出
- 5 支新聞爬蟲

---

## Step 1｜crawlers/news/mops.py（MOPS 重大訊息）

```python
# crawlers/news/mops.py
from datetime import datetime, date
from loguru import logger
from crawlers.base.base_news_crawler import BaseNewsCrawler, NewsItem
from crawlers.news.stock_mention_extractor import extractor
from db.models import NewsSourceEnum, NewsCategoryEnum


class MOPSNewsCrawler(BaseNewsCrawler):
    """
    公開資訊觀測站重大訊息爬蟲
    資料來源：MOPS t05sr010_1
    盤中每 15 分鐘執行、盤後 16:00 補爬
    """

    crawler_name = "MOPSNewsCrawler"
    referer_url = "https://mops.twse.com.tw/"
    BASE_URL = "https://mops.twse.com.tw/mops/web/ajax_t05sr010_1"

    # 公告類型關鍵字 → NewsCategory 映射
    CATEGORY_MAP = {
        "財務報告": NewsCategoryEnum.MAJOR,
        "財報": NewsCategoryEnum.MAJOR,
        "董事會": NewsCategoryEnum.MAJOR,
        "法說會": NewsCategoryEnum.ANALYST,
        "停止": NewsCategoryEnum.OFFICIAL,
        "恢復": NewsCategoryEnum.OFFICIAL,
        "變更": NewsCategoryEnum.OFFICIAL,
    }

    async def fetch_news_list(self) -> list[dict]:
        today = date.today().strftime("%Y%m%d")
        try:
            data = await self._fetch_json(
                self.BASE_URL,
                params={
                    "encodeURIComponent": "1",
                    "step": "1",
                    "TYPEK": "all",
                    "off": "1",
                    "firstin": "1",
                    "date": today,
                    "id": "",
                    "key": "",
                },
            )
            return data if isinstance(data, list) else data.get("data", [])
        except Exception as e:
            logger.warning(f"[{self.crawler_name}] fetch failed: {e}")
            return []

    async def parse_news_item(self, raw: dict) -> NewsItem | None:
        """
        MOPS 資料結構：
        {
            "公司代號": "2330",
            "公司名稱": "台積電",
            "發言日期": "113/01/15",
            "發言時間": "14:30:00",
            "主旨": "公告...",
            "序號": "xxx"
        }
        """
        try:
            stock_id = str(raw.get("公司代號", "")).strip()
            company = str(raw.get("公司名稱", "")).strip()
            title = str(raw.get("主旨", "")).strip()
            date_str = str(raw.get("發言日期", "")).strip()
            time_str = str(raw.get("發言時間", "00:00:00")).strip()
            seq = str(raw.get("序號", "")).strip()

            if not title or not stock_id:
                return None

            # 解析日期（民國年）
            from pipeline.cleaner import DataCleaner
            d = DataCleaner.parse_tw_date(date_str)
            if not d:
                return None

            # 組合 published_at
            try:
                published_at = datetime.combine(
                    d,
                    datetime.strptime(time_str, "%H:%M:%S").time(),
                )
            except ValueError:
                published_at = datetime.combine(d, datetime.min.time())

            # 建立唯一 URL（MOPS 無標準 URL，用序號組合）
            url = f"https://mops.twse.com.tw/mops/web/t05sr010_1?seq={seq}&date={date_str}"

            # 判斷 category
            category = NewsCategoryEnum.MAJOR
            for keyword, cat in self.CATEGORY_MAP.items():
                if keyword in title:
                    category = cat
                    break

            return NewsItem(
                title=f"【{company}】{title}",
                url=url,
                source=NewsSourceEnum.MOPS,
                category=category,
                published_at=published_at,
                is_mops_permanent=True,
                related_stock_ids=[stock_id] if stock_id.isdigit() else [],
            )
        except Exception as e:
            logger.warning(f"[{self.crawler_name}] parse error: {e}, raw={raw}")
            return None
```

---

## Step 2｜crawlers/news/cnyes.py（鉅亨網 RSS）

```python
# crawlers/news/cnyes.py
import feedparser
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from loguru import logger
from crawlers.base.base_news_crawler import BaseNewsCrawler, NewsItem
from crawlers.news.stock_mention_extractor import extractor
from db.models import NewsSourceEnum, NewsCategoryEnum


class CnyesNewsCrawler(BaseNewsCrawler):
    """
    鉅亨網台股新聞 RSS 爬蟲
    盤前 08:00 一次 + 盤中每 30 分鐘
    """

    crawler_name = "CnyesNewsCrawler"
    RSS_URL = "https://feeds.cnyes.com/market/tw/news.rss"

    async def fetch_news_list(self) -> list:
        """使用 feedparser 解析 RSS"""
        try:
            response_text = await self._fetch_text(self.RSS_URL)
            feed = feedparser.parse(response_text)
            return feed.entries
        except Exception as e:
            logger.warning(f"[{self.crawler_name}] RSS fetch failed: {e}")
            return []

    async def parse_news_item(self, raw) -> NewsItem | None:
        try:
            title = getattr(raw, "title", "").strip()
            url = getattr(raw, "link", "").strip()
            summary = getattr(raw, "summary", None)

            if not title or not url:
                return None

            # 解析發布時間
            published_at = datetime.now(timezone.utc)
            if hasattr(raw, "published"):
                try:
                    published_at = parsedate_to_datetime(raw.published)
                except Exception:
                    pass

            # 解析關聯股票
            full_text = f"{title} {summary or ''}"
            stock_ids = await extractor.extract(full_text)

            return NewsItem(
                title=title,
                url=url,
                source=NewsSourceEnum.CNYES,
                category=NewsCategoryEnum.MARKET,
                published_at=published_at,
                summary=summary[:500] if summary else None,
                related_stock_ids=stock_ids,
            )
        except Exception as e:
            logger.warning(f"[{self.crawler_name}] parse error: {e}")
            return None
```

---

## Step 3｜crawlers/news/yahoo.py（Yahoo 奇摩股市）

```python
# crawlers/news/yahoo.py
from datetime import datetime, timezone
from bs4 import BeautifulSoup
from loguru import logger
from crawlers.base.base_news_crawler import BaseNewsCrawler, NewsItem
from db.models import NewsSourceEnum, NewsCategoryEnum
from db.connection import get_session
from db.repository import get_all_stock_map


class YahooFinanceNewsCrawler(BaseNewsCrawler):
    """
    Yahoo 奇摩股市個股新聞爬蟲
    針對熱門/追蹤股票逐一抓取
    盤中每 30 分鐘執行
    """

    crawler_name = "YahooFinanceNewsCrawler"
    referer_url = "https://tw.stock.yahoo.com/"
    BASE_URL = "https://tw.stock.yahoo.com/quote/{stock_id}/news"

    # 只爬取前 N 支成交量最大的股票（避免請求過多）
    MAX_STOCKS = 50

    async def fetch_news_list(self) -> list[dict]:
        """取得熱門股票列表，逐一抓取新聞"""
        async with get_session() as session:
            stock_map = await get_all_stock_map(session)

        # 簡化：只取 TWSE 前 50 支（實際可依成交量排序）
        stock_ids = list(stock_map.keys())[:self.MAX_STOCKS]

        all_items = []
        for stock_id in stock_ids:
            try:
                items = await self._fetch_stock_news(stock_id)
                all_items.extend(items)
                await self._random_delay()
            except Exception as e:
                logger.warning(f"[{self.crawler_name}] {stock_id} failed: {e}")
                continue

        return all_items

    async def _fetch_stock_news(self, stock_id: str) -> list[dict]:
        url = self.BASE_URL.format(stock_id=stock_id)
        html = await self._fetch_text(url)
        soup = BeautifulSoup(html, "lxml")

        items = []
        # Yahoo 新聞列表選擇器（可能隨版面更新）
        for article in soup.select("li.js-stream-content, div[data-testid='news-item']"):
            try:
                a_tag = article.find("a", href=True)
                if not a_tag:
                    continue
                title = a_tag.get_text(strip=True)
                link = a_tag["href"]
                if not link.startswith("http"):
                    link = f"https://tw.stock.yahoo.com{link}"

                items.append({
                    "title": title,
                    "url": link,
                    "stock_id": stock_id,
                    "published_at": datetime.now(timezone.utc),
                })
            except Exception:
                continue

        return items

    async def parse_news_item(self, raw: dict) -> NewsItem | None:
        if not raw.get("title") or not raw.get("url"):
            return None

        return NewsItem(
            title=raw["title"],
            url=raw["url"],
            source=NewsSourceEnum.YAHOO,
            category=NewsCategoryEnum.MARKET,
            published_at=raw.get("published_at", datetime.now(timezone.utc)),
            related_stock_ids=[raw["stock_id"]] if raw.get("stock_id") else [],
        )
```

---

## Step 4｜crawlers/news/moneydj.py 與 twse_announcement.py（骨架）

```python
# crawlers/news/moneydj.py
class MoneyDJNewsCrawler(BaseNewsCrawler):
    """
    MoneyDJ 台股新聞爬蟲
    盤後 14:00 執行一次
    """
    crawler_name = "MoneyDJNewsCrawler"
    # URL: https://www.moneydj.com/KMDJ/News/NewsCategory.aspx?a=Taiwan
    # 解析 HTML 表格，抓取標題、時間、連結


# crawlers/news/twse_announcement.py
class TWSeAnnouncementCrawler(BaseNewsCrawler):
    """
    證交所公告爬蟲（停復牌、變更交易方式）
    盤後 14:00 執行一次
    """
    crawler_name = "TWSeAnnouncementCrawler"
    # URL: https://www.twse.com.tw/rwd/zh/announcement/...
    # category = official
    # is_mops_permanent = False
```

---

## 驗收檢查

| 爬蟲 | 測試方式 | 預期結果 |
|------|---------|---------|
| `MOPSNewsCrawler` | `await crawler.run()` | DB news 新增今日 MOPS 公告 |
| `CnyesNewsCrawler` | `await crawler.run()` | DB news 新增鉅亨新聞，含股票關聯 |
| `YahooFinanceNewsCrawler` | `await crawler.run()` | DB news 新增 Yahoo 新聞 |
| 重複執行 | 執行兩次 | URL 重複不重複寫入 |
| MOPS 股票關聯 | 查 news_stock_relations | 每則 MOPS 新聞有對應 stock_id |
| 鉅亨股票關聯 | 標題含「台積電」 | relations 含 2330 |

---

## 注意事項
- MOPS 的 URL 用序號組合（無官方永久連結），確保唯一性即可
- Yahoo 爬蟲的 HTML 選擇器可能隨 Yahoo 改版失效，需定期維護
- 新聞爬蟲的 `is_mops_permanent` 只有 MOPS 重大訊息設為 `True`
- 鉅亨 RSS 是最穩定的新聞來源，建議優先維護


---

---
name: C-08-crawler-scheduler
description: 建立爬蟲排程系統，使用 APScheduler AsyncIOScheduler 設定所有行情與新聞爬蟲的執行時間。包含台灣時區設定、週一至週五限制、misfire grace time、graceful shutdown。需在 C-06、C-07 完成後執行。
---

# C-08｜排程系統

## 角色
後端工程師 C — Crawler Service

## 輸入
- C-06 完成（所有行情爬蟲）
- C-07 完成（所有新聞爬蟲）

## 輸出
- `scheduler/jobs.py` — 完整排程設定

---

## 執行步驟

### Step 1｜scheduler/jobs.py

```python
# scheduler/jobs.py
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from loguru import logger

# 行情爬蟲
from crawlers.quote.market_index import MarketIndexCrawler
from crawlers.quote.twse_daily import TWSEDailyQuoteCrawler
from crawlers.quote.tpex_daily import TPEXDailyQuoteCrawler
from crawlers.quote.institutional_twse import InstitutionalCrawler
from crawlers.quote.institutional_tpex import InstitutionalTPEXCrawler
from crawlers.quote.margin_twse import MarginTradingCrawler
from crawlers.quote.margin_tpex import MarginTradingTPEXCrawler
from crawlers.quote.sector import SectorCrawler

# 新聞爬蟲
from crawlers.news.mops import MOPSNewsCrawler
from crawlers.news.cnyes import CnyesNewsCrawler
from crawlers.news.yahoo import YahooFinanceNewsCrawler
from crawlers.news.moneydj import MoneyDJNewsCrawler
from crawlers.news.twse_announcement import TWSeAnnouncementCrawler

TZ = "Asia/Taipei"
WEEKDAYS = "mon-fri"
MISFIRE_GRACE = 900  # 15 分鐘（秒），超過則跳過此次


# ── Runner helpers ──

async def run_crawler(crawler_class: type) -> None:
    """安全執行爬蟲，捕捉例外不影響排程"""
    crawler = crawler_class()
    try:
        await crawler.run()
    except Exception as e:
        logger.error(f"[Scheduler] {crawler_class.__name__} error: {e}")


async def start_scheduler() -> AsyncIOScheduler:
    scheduler = AsyncIOScheduler(timezone=TZ)

    # ──────────────────────────────────────────
    # 行情排程（僅週一至週五）
    # ──────────────────────────────────────────

    # 14:35 大盤指數
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=14, minute=35, day_of_week=WEEKDAYS, timezone=TZ),
        args=[MarketIndexCrawler],
        id="market_index",
        name="大盤指數",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    # 14:40 上市個股行情
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=14, minute=40, day_of_week=WEEKDAYS, timezone=TZ),
        args=[TWSEDailyQuoteCrawler],
        id="twse_daily",
        name="上市每日行情",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    # 14:45 上櫃個股行情
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=14, minute=45, day_of_week=WEEKDAYS, timezone=TZ),
        args=[TPEXDailyQuoteCrawler],
        id="tpex_daily",
        name="上櫃每日行情",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    # 15:30 三大法人（上市）
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=15, minute=30, day_of_week=WEEKDAYS, timezone=TZ),
        args=[InstitutionalCrawler],
        id="institutional_twse",
        name="上市三大法人",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    # 15:32 三大法人（上櫃）
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=15, minute=32, day_of_week=WEEKDAYS, timezone=TZ),
        args=[InstitutionalTPEXCrawler],
        id="institutional_tpex",
        name="上櫃三大法人",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    # 16:00 融資融券（上市）
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=16, minute=0, day_of_week=WEEKDAYS, timezone=TZ),
        args=[MarginTradingCrawler],
        id="margin_twse",
        name="上市融資融券",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    # 16:02 融資融券（上櫃）
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=16, minute=2, day_of_week=WEEKDAYS, timezone=TZ),
        args=[MarginTradingTPEXCrawler],
        id="margin_tpex",
        name="上櫃融資融券",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    # 16:05 類股指數
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=16, minute=5, day_of_week=WEEKDAYS, timezone=TZ),
        args=[SectorCrawler],
        id="sector",
        name="類股指數",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    # ──────────────────────────────────────────
    # 新聞排程
    # ──────────────────────────────────────────

    # 08:00 每日盤前 - 鉅亨新聞
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=8, minute=0, day_of_week=WEEKDAYS, timezone=TZ),
        args=[CnyesNewsCrawler],
        id="cnyes_premarket",
        name="盤前鉅亨新聞",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    # 09:00 ~ 13:30 每 15 分鐘 - MOPS 重大訊息
    scheduler.add_job(
        run_crawler,
        CronTrigger(
            hour="9-13", minute="0,15,30,45",
            day_of_week=WEEKDAYS, timezone=TZ,
        ),
        args=[MOPSNewsCrawler],
        id="mops_intraday",
        name="盤中MOPS",
        misfire_grace_time=300,
        replace_existing=True,
    )

    # 09:00 ~ 13:30 每 30 分鐘 - 鉅亨新聞
    scheduler.add_job(
        run_crawler,
        CronTrigger(
            hour="9-13", minute="0,30",
            day_of_week=WEEKDAYS, timezone=TZ,
        ),
        args=[CnyesNewsCrawler],
        id="cnyes_intraday",
        name="盤中鉅亨新聞",
        misfire_grace_time=300,
        replace_existing=True,
    )

    # 09:00 ~ 13:30 每 30 分鐘 - Yahoo 新聞
    scheduler.add_job(
        run_crawler,
        CronTrigger(
            hour="9-13", minute="5,35",
            day_of_week=WEEKDAYS, timezone=TZ,
        ),
        args=[YahooFinanceNewsCrawler],
        id="yahoo_intraday",
        name="盤中Yahoo新聞",
        misfire_grace_time=300,
        replace_existing=True,
    )

    # 14:00 盤後 - MoneyDJ + 證交所公告
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=14, minute=0, day_of_week=WEEKDAYS, timezone=TZ),
        args=[MoneyDJNewsCrawler],
        id="moneydj_postmarket",
        name="盤後MoneyDJ新聞",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=14, minute=5, day_of_week=WEEKDAYS, timezone=TZ),
        args=[TWSeAnnouncementCrawler],
        id="twse_announcement",
        name="證交所公告",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    # 16:00 補爬 MOPS（確保今日所有公告都抓到）
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=16, minute=10, day_of_week=WEEKDAYS, timezone=TZ),
        args=[MOPSNewsCrawler],
        id="mops_postmarket",
        name="盤後MOPS補爬",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    scheduler.start()

    # 印出所有排程
    jobs = scheduler.get_jobs()
    logger.info(f"Scheduler started with {len(jobs)} jobs:")
    for job in jobs:
        logger.info(f"  [{job.id}] {job.name} → next: {job.next_run_time}")

    return scheduler
```

---

### Step 2｜手動觸發支援（給 Admin 後台使用）

```python
# scheduler/manual_trigger.py
from loguru import logger
from crawlers.quote.twse_daily import TWSEDailyQuoteCrawler
from crawlers.quote.tpex_daily import TPEXDailyQuoteCrawler
from crawlers.quote.institutional_twse import InstitutionalCrawler
from crawlers.quote.margin_twse import MarginTradingCrawler
from crawlers.news.mops import MOPSNewsCrawler

CRAWLER_MAP = {
    "twse_daily": TWSEDailyQuoteCrawler,
    "tpex_daily": TPEXDailyQuoteCrawler,
    "institutional_twse": InstitutionalCrawler,
    "margin_twse": MarginTradingCrawler,
    "mops": MOPSNewsCrawler,
}


async def trigger_crawler(crawler_id: str) -> dict:
    """手動觸發指定爬蟲（由 Admin API 呼叫）"""
    if crawler_id not in CRAWLER_MAP:
        return {"success": False, "error": f"Unknown crawler: {crawler_id}"}

    crawler_class = CRAWLER_MAP[crawler_id]
    crawler = crawler_class()

    try:
        count = await crawler.run()
        return {"success": True, "count": count, "crawler": crawler_id}
    except Exception as e:
        logger.error(f"Manual trigger {crawler_id} failed: {e}")
        return {"success": False, "error": str(e)}
```

---

## 排程總覽

| Job ID | 名稱 | 時間 | 爬蟲 |
|--------|------|------|------|
| market_index | 大盤指數 | 14:35 週一至五 | MarketIndexCrawler |
| twse_daily | 上市行情 | 14:40 週一至五 | TWSEDailyQuoteCrawler |
| tpex_daily | 上櫃行情 | 14:45 週一至五 | TPEXDailyQuoteCrawler |
| institutional_twse | 上市法人 | 15:30 週一至五 | InstitutionalCrawler |
| institutional_tpex | 上櫃法人 | 15:32 週一至五 | InstitutionalTPEXCrawler |
| margin_twse | 上市融資券 | 16:00 週一至五 | MarginTradingCrawler |
| margin_tpex | 上櫃融資券 | 16:02 週一至五 | MarginTradingTPEXCrawler |
| sector | 類股指數 | 16:05 週一至五 | SectorCrawler |
| cnyes_premarket | 盤前新聞 | 08:00 週一至五 | CnyesNewsCrawler |
| mops_intraday | 盤中MOPS | 09:00~13:45 每15分 | MOPSNewsCrawler |
| cnyes_intraday | 盤中鉅亨 | 09:00~13:30 每30分 | CnyesNewsCrawler |
| yahoo_intraday | 盤中Yahoo | 09:05~13:35 每30分 | YahooFinanceNewsCrawler |
| moneydj_postmarket | 盤後MoneyDJ | 14:00 週一至五 | MoneyDJNewsCrawler |
| twse_announcement | 證交所公告 | 14:05 週一至五 | TWSeAnnouncementCrawler |
| mops_postmarket | 盤後MOPS補爬 | 16:10 週一至五 | MOPSNewsCrawler |

---

## 驗收檢查

| 項目 | 測試方式 | 預期結果 |
|------|---------|---------|
| 排程啟動 | `uv run python main.py` | log 顯示 15 個 jobs + next_run_time |
| 時區正確 | 查看 next_run_time | 顯示台灣時間 |
| 週末不執行 | 週六/日觀察 | 無任何爬蟲觸發 |
| 手動觸發 | `await trigger_crawler("twse_daily")` | 立即執行並回傳 count |
| Graceful shutdown | Ctrl+C | 排程正常停止，無資料遺失 |

---

## 注意事項
- `misfire_grace_time=900`（15 分鐘）：服務重啟後，若錯過的時間在 15 分鐘內，自動補執行
- 盤中新聞爬蟲間隔錯開（:00/:05/:30/:35），避免同時發出大量請求
- `replace_existing=True` 確保重啟後不產生重複 job
- 法人與融資券排程錯開 2 分鐘，避免同時大量寫入 DB


---

---
name: C-09-crawler-backfill-scripts
description: 建立爬蟲補爬與歷史資料回填腳本，包含 CLI 補爬工具（指定日期/區間/強制覆蓋）與歷史回填腳本（近 2 年、tqdm 進度條、統計報告）。需在 C-06 完成後執行。
---

# C-09｜補爬與回填腳本

## 角色
後端工程師 C — Crawler Service

## 輸入
- C-06 完成（所有行情爬蟲）
- C-04 完成（DataWriter）

## 輸出
- `scripts/backfill.py` — 指定日期補爬 CLI
- `scripts/backfill_history.py` — 歷史資料回填

---

## Step 1｜scripts/backfill.py（CLI 補爬工具）

```python
#!/usr/bin/env python
# scripts/backfill.py
"""
補爬指定日期的資料

使用方式：
  uv run python scripts/backfill.py --crawler twse_daily --date 2025-01-15
  uv run python scripts/backfill.py --crawler institutional_twse --from 2025-01-01 --to 2025-01-31
  uv run python scripts/backfill.py --crawler twse_daily --date 2025-01-15 --force
"""
import argparse
import asyncio
import sys
from datetime import date, timedelta
from pathlib import Path

# 加入專案根目錄到 Python path
sys.path.insert(0, str(Path(__file__).parent.parent))

from loguru import logger
from monitor.logger import setup_logger
from config import settings

# 爬蟲映射
CRAWLER_MAP = {
    "market_index": ("crawlers.quote.market_index", "MarketIndexCrawler"),
    "twse_daily": ("crawlers.quote.twse_daily", "TWSEDailyQuoteCrawler"),
    "tpex_daily": ("crawlers.quote.tpex_daily", "TPEXDailyQuoteCrawler"),
    "institutional_twse": ("crawlers.quote.institutional_twse", "InstitutionalCrawler"),
    "institutional_tpex": ("crawlers.quote.institutional_tpex", "InstitutionalTPEXCrawler"),
    "margin_twse": ("crawlers.quote.margin_twse", "MarginTradingCrawler"),
    "margin_tpex": ("crawlers.quote.margin_tpex", "MarginTradingTPEXCrawler"),
    "sector": ("crawlers.quote.sector", "SectorCrawler"),
    "mops": ("crawlers.news.mops", "MOPSNewsCrawler"),
}


def get_crawler_class(name: str):
    if name not in CRAWLER_MAP:
        raise ValueError(f"Unknown crawler: {name}. Available: {list(CRAWLER_MAP.keys())}")
    module_path, class_name = CRAWLER_MAP[name]
    import importlib
    module = importlib.import_module(module_path)
    return getattr(module, class_name)


def is_trading_day(d: date) -> bool:
    """
    簡單判斷是否為交易日
    排除週六日（台股假日需另外維護清單）
    """
    return d.weekday() < 5  # 0=週一, 4=週五


def date_range(start: date, end: date) -> list[date]:
    """產生日期範圍（排除週末）"""
    dates = []
    current = start
    while current <= end:
        if is_trading_day(current):
            dates.append(current)
        current += timedelta(days=1)
    return dates


async def backfill_single(
    crawler_class,
    target_date: date,
    force: bool = False,
) -> bool:
    """
    補爬單一日期
    force=True 時覆蓋已有資料
    """
    crawler = crawler_class()

    # 注入目標日期（各爬蟲需支援 target_date 參數）
    # 大多數爬蟲用 date.today()，補爬時需覆寫
    if hasattr(crawler, "set_target_date"):
        crawler.set_target_date(target_date)

    try:
        count = await crawler.crawl()
        logger.success(f"  ✓ {target_date} → {count} records")
        return True
    except Exception as e:
        logger.error(f"  ✗ {target_date} → {e}")
        return False


async def main() -> None:
    parser = argparse.ArgumentParser(description="台股資料補爬工具")
    parser.add_argument("--crawler", required=True, help="爬蟲名稱")
    parser.add_argument("--date", help="單一日期（YYYY-MM-DD）")
    parser.add_argument("--from", dest="from_date", help="起始日期（YYYY-MM-DD）")
    parser.add_argument("--to", dest="to_date", help="結束日期（YYYY-MM-DD）")
    parser.add_argument("--force", action="store_true", help="強制覆蓋已有資料")
    args = parser.parse_args()

    setup_logger(settings.log_level)

    try:
        crawler_class = get_crawler_class(args.crawler)
    except ValueError as e:
        logger.error(str(e))
        sys.exit(1)

    # 建立日期列表
    if args.date:
        dates = [date.fromisoformat(args.date)]
    elif args.from_date and args.to_date:
        dates = date_range(
            date.fromisoformat(args.from_date),
            date.fromisoformat(args.to_date),
        )
    else:
        logger.error("需提供 --date 或 --from + --to")
        sys.exit(1)

    logger.info(f"補爬 {args.crawler}，共 {len(dates)} 個交易日")
    if args.force:
        logger.warning("--force 模式：將覆蓋已有資料")

    success = 0
    failed = 0

    for d in dates:
        ok = await backfill_single(crawler_class, d, args.force)
        if ok:
            success += 1
        else:
            failed += 1
        await asyncio.sleep(2)  # 避免請求過快

    logger.info(f"完成：成功 {success}，失敗 {failed}")


if __name__ == "__main__":
    asyncio.run(main())
```

---

## Step 2｜scripts/backfill_history.py（歷史回填）

```python
#!/usr/bin/env python
# scripts/backfill_history.py
"""
歷史資料回填腳本（初次部署使用）

使用方式：
  uv run python scripts/backfill_history.py
  uv run python scripts/backfill_history.py --years 1
  uv run python scripts/backfill_history.py --from 2020-01-01 --to 2025-01-01
"""
import argparse
import asyncio
import sys
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))

from loguru import logger
from tqdm import tqdm
from monitor.logger import setup_logger
from config import settings

from crawlers.quote.twse_daily import TWSEDailyQuoteCrawler
from crawlers.quote.tpex_daily import TPEXDailyQuoteCrawler
from crawlers.quote.institutional_twse import InstitutionalCrawler
from crawlers.quote.margin_twse import MarginTradingCrawler


CRAWLERS_ORDER = [
    ("上市行情", TWSEDailyQuoteCrawler),
    ("上櫃行情", TPEXDailyQuoteCrawler),
    ("三大法人", InstitutionalCrawler),
    ("融資融券", MarginTradingCrawler),
]


def is_trading_day(d: date) -> bool:
    return d.weekday() < 5


def get_trading_days(start: date, end: date) -> list[date]:
    days = []
    cur = start
    while cur <= end:
        if is_trading_day(cur):
            days.append(cur)
        cur += timedelta(days=1)
    return days


async def run_one_day(crawler_class, target_date: date) -> bool:
    """回填單一交易日單一爬蟲"""
    crawler = crawler_class()
    if hasattr(crawler, "set_target_date"):
        crawler.set_target_date(target_date)
    try:
        await crawler.crawl()
        return True
    except Exception as e:
        logger.warning(f"  ✗ {target_date} {crawler_class.__name__}: {e}")
        return False


async def main() -> None:
    parser = argparse.ArgumentParser(description="歷史資料回填")
    parser.add_argument("--years", type=int, default=2, help="回填年數（預設 2 年）")
    parser.add_argument("--from", dest="from_date", help="起始日期（YYYY-MM-DD）")
    parser.add_argument("--to", dest="to_date", help="結束日期（YYYY-MM-DD）")
    args = parser.parse_args()

    setup_logger("INFO")

    today = date.today()
    if args.from_date and args.to_date:
        start = date.fromisoformat(args.from_date)
        end = date.fromisoformat(args.to_date)
    else:
        start = date(today.year - args.years, today.month, today.day)
        end = today

    trading_days = get_trading_days(start, end)
    total = len(trading_days)

    logger.info(f"回填期間：{start} ~ {end}，共 {total} 個交易日")
    logger.info("注意：此腳本約需 30~60 分鐘，請確認資料庫連線正常")
    print("按 Enter 開始，Ctrl+C 取消...")
    input()

    # 統計
    stats: dict[str, dict[str, int]] = {
        name: {"success": 0, "failed": 0}
        for name, _ in CRAWLERS_ORDER
    }

    # 依日期逐一回填
    with tqdm(total=total, desc="回填進度", unit="日") as pbar:
        for d in trading_days:
            pbar.set_postfix(date=str(d))

            for name, crawler_class in CRAWLERS_ORDER:
                ok = await run_one_day(crawler_class, d)
                if ok:
                    stats[name]["success"] += 1
                else:
                    stats[name]["failed"] += 1
                await asyncio.sleep(1.5)  # 每次請求間隔 1.5 秒

            pbar.update(1)

    # 統計報告
    print("\n" + "=" * 50)
    print("📊 回填統計報告")
    print("=" * 50)
    for name, stat in stats.items():
        total_attempts = stat["success"] + stat["failed"]
        success_rate = stat["success"] / total_attempts * 100 if total_attempts else 0
        print(f"{name:15} 成功: {stat['success']:4d}  失敗: {stat['failed']:4d}  成功率: {success_rate:.1f}%")
    print("=" * 50)
    print("回填完成！")


if __name__ == "__main__":
    asyncio.run(main())
```

---

## 使用範例

```bash
# 補爬今天的上市行情
uv run python scripts/backfill.py --crawler twse_daily --date 2025-01-15

# 補爬整個一月的法人資料
uv run python scripts/backfill.py --crawler institutional_twse \
  --from 2025-01-01 --to 2025-01-31

# 初次部署：回填近 2 年歷史資料
uv run python scripts/backfill_history.py

# 回填指定區間
uv run python scripts/backfill_history.py \
  --from 2023-01-01 --to 2025-01-01
```

---

## 驗收檢查

| 項目 | 測試方式 | 預期結果 |
|------|---------|---------|
| 單日補爬 | `--date 2025-01-15` | 正確日期的資料寫入 DB |
| 區間補爬 | `--from ... --to ...` | 每個交易日都補爬 |
| 週末跳過 | 區間含週末 | 週六日不執行 |
| 進度條 | 執行 `backfill_history.py` | tqdm 進度正確更新 |
| 統計報告 | 完成後 | 顯示各爬蟲成功/失敗筆數 |
| 錯誤不中斷 | 某日爬蟲失敗 | 繼續執行下一日 |

---

## 注意事項
- 歷史回填每次請求間隔 1.5 秒，2 年資料約需 45 分鐘
- 各爬蟲需實作 `set_target_date(date)` 方法才能支援補爬（非 date.today()）
- `--force` 使用 upsert，重複執行安全
- 初次部署建議在離峰時間執行（晚間或週末）


---

---
name: C-10-crawler-monitoring-logging
description: 建立爬蟲服務的監控與日誌系統，包含 loguru 結構化日誌設定（輪替/保留）、失敗告警機制（連續失敗 N 次觸發 Email/Slack）。需在 C-01 完成後執行，可與其他 Agent 並行。
---

# C-10｜監控與日誌

## 角色
後端工程師 C — Crawler Service

## 輸入
- C-01 完成（專案骨架、config.py）

## 輸出
- `monitor/logger.py` — loguru 結構化日誌
- `monitor/alert.py` — 失敗告警（Email + Slack）

---

## 執行步驟

### Step 1｜monitor/logger.py

```python
# monitor/logger.py
import sys
from pathlib import Path
from loguru import logger


def setup_logger(level: str = "INFO") -> None:
    """
    設定 loguru 結構化日誌

    - 開發環境：彩色輸出到 console
    - 所有環境：寫入 logs/ 目錄（每日輪替，保留 30 天）
    - 等級：DEBUG / INFO / WARNING / ERROR / CRITICAL
    """
    # 移除預設 handler
    logger.remove()

    # Console handler（彩色格式）
    logger.add(
        sys.stdout,
        level=level,
        format=(
            "<green>{time:YYYY-MM-DD HH:mm:ss}</green> | "
            "<level>{level: <8}</level> | "
            "<cyan>{name}</cyan>:<cyan>{line}</cyan> | "
            "<level>{message}</level>"
        ),
        colorize=True,
        enqueue=True,          # 非同步寫入，不阻塞主線程
    )

    # File handler（JSON 格式，便於 log 分析）
    log_dir = Path("logs")
    log_dir.mkdir(exist_ok=True)

    logger.add(
        log_dir / "crawler_{time:YYYY-MM-DD}.log",
        level=level,
        format=(
            "{time:YYYY-MM-DD HH:mm:ss.SSS} | "
            "{level: <8} | "
            "{name}:{line} | "
            "{message}"
        ),
        rotation="00:00",      # 每日午夜輪替
        retention="30 days",   # 保留 30 天
        compression="gz",      # 壓縮舊 log
        encoding="utf-8",
        enqueue=True,
    )

    # 錯誤專用 log（只記錄 ERROR 以上）
    logger.add(
        log_dir / "error_{time:YYYY-MM-DD}.log",
        level="ERROR",
        rotation="00:00",
        retention="90 days",   # 錯誤 log 保留更久
        compression="gz",
        encoding="utf-8",
        enqueue=True,
    )

    logger.info(f"Logger initialized [level={level}]")


def get_crawler_logger(crawler_name: str):
    """
    取得帶有爬蟲名稱 context 的 logger
    使用方式：
        log = get_crawler_logger("TWSEDailyQuoteCrawler")
        log.info("Starting...")
    """
    return logger.bind(crawler=crawler_name)
```

---

### Step 2｜monitor/alert.py

```python
# monitor/alert.py
import asyncio
import smtplib
from collections import defaultdict
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import datetime

import httpx
from loguru import logger

from config import settings


class AlertManager:
    """
    爬蟲失敗告警管理器

    策略：
    - 記錄每個爬蟲的連續失敗次數
    - 達到閾值時觸發告警（Email + Slack）
    - 成功後重置計數器
    """

    def __init__(self) -> None:
        self._fail_counts: dict[str, int] = defaultdict(int)
        self._threshold = settings.alert_fail_threshold
        self._alerted: set[str] = set()  # 已告警（避免重複告警）

    def record_success(self, crawler_name: str) -> None:
        """爬蟲成功，重置計數器"""
        if crawler_name in self._fail_counts:
            del self._fail_counts[crawler_name]
        self._alerted.discard(crawler_name)

    async def record_failure(self, crawler_name: str, error: str) -> None:
        """爬蟲失敗，累加計數，達閾值觸發告警"""
        self._fail_counts[crawler_name] += 1
        count = self._fail_counts[crawler_name]

        logger.warning(
            f"[AlertManager] {crawler_name} failed "
            f"({count}/{self._threshold}): {error}"
        )

        if count >= self._threshold and crawler_name not in self._alerted:
            self._alerted.add(crawler_name)
            await self._trigger_alert(crawler_name, count, error)

    async def _trigger_alert(
        self,
        crawler_name: str,
        fail_count: int,
        last_error: str,
    ) -> None:
        """觸發告警（Email + Slack）"""
        now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        subject = f"⚠️ 爬蟲告警：{crawler_name} 連續失敗 {fail_count} 次"
        body = (
            f"爬蟲名稱：{crawler_name}\n"
            f"失敗次數：{fail_count} 次（閾值：{self._threshold}）\n"
            f"最後錯誤：{last_error}\n"
            f"時間：{now}\n\n"
            f"請檢查 crawler_logs 表或服務日誌。"
        )

        logger.critical(f"[ALERT] {subject}")

        # 並行發送 Email 和 Slack
        tasks = []
        if settings.alert_email:
            tasks.append(self._send_email(subject, body))
        if settings.slack_webhook_url:
            tasks.append(self._send_slack(subject, body))

        if tasks:
            results = await asyncio.gather(*tasks, return_exceptions=True)
            for result in results:
                if isinstance(result, Exception):
                    logger.error(f"[AlertManager] Alert send failed: {result}")

    async def _send_email(self, subject: str, body: str) -> None:
        """發送 Email 告警（使用 SMTP）"""
        if not settings.alert_email:
            return

        try:
            msg = MIMEMultipart()
            msg["From"] = settings.alert_email
            msg["To"] = settings.alert_email
            msg["Subject"] = subject
            msg.attach(MIMEText(body, "plain", "utf-8"))

            # 使用 asyncio.to_thread 避免阻塞
            def _send():
                with smtplib.SMTP("localhost", 25) as smtp:
                    smtp.send_message(msg)

            await asyncio.to_thread(_send)
            logger.info(f"[AlertManager] Email sent to {settings.alert_email}")
        except Exception as e:
            logger.error(f"[AlertManager] Email failed: {e}")

    async def _send_slack(self, subject: str, body: str) -> None:
        """發送 Slack Webhook 告警"""
        if not settings.slack_webhook_url:
            return

        payload = {
            "text": f"*{subject}*\n```{body}```",
        }

        try:
            async with httpx.AsyncClient(timeout=10) as client:
                response = await client.post(settings.slack_webhook_url, json=payload)
                response.raise_for_status()
            logger.info("[AlertManager] Slack notification sent")
        except Exception as e:
            logger.error(f"[AlertManager] Slack failed: {e}")

    def get_status(self) -> dict:
        """取得所有爬蟲的告警狀態（供 Admin API 查詢）"""
        return {
            "fail_counts": dict(self._fail_counts),
            "alerted": list(self._alerted),
            "threshold": self._threshold,
        }


# 全域 AlertManager 實例
alert_manager = AlertManager()
```

---

### Step 3｜整合 AlertManager 至 BaseCrawler

更新 `crawlers/base/base_crawler.py` 的 `run()` 方法：

```python
# 在 crawlers/base/base_crawler.py 的 run() 中加入
from monitor.alert import alert_manager

async def run(self) -> None:
    start_time = time.monotonic()
    logger.info(f"[{self.crawler_name}] Starting...")

    try:
        count = await self._run_with_retry()
        duration_ms = int((time.monotonic() - start_time) * 1000)

        async with get_session() as session:
            await write_crawler_log(
                session,
                crawler_name=self.crawler_name,
                status="success",
                records_count=count,
                duration_ms=duration_ms,
            )

        # 成功：重置告警計數器
        alert_manager.record_success(self.crawler_name)
        logger.success(f"[{self.crawler_name}] Done. {count} records in {duration_ms}ms")

    except Exception as e:
        duration_ms = int((time.monotonic() - start_time) * 1000)
        logger.error(f"[{self.crawler_name}] Failed: {e}")

        async with get_session() as session:
            await write_crawler_log(
                session,
                crawler_name=self.crawler_name,
                status="failed",
                error_message=str(e)[:1000],
                duration_ms=duration_ms,
            )

        # 失敗：累加告警計數
        await alert_manager.record_failure(self.crawler_name, str(e))
        raise
```

---

## Log 格式範例

### Console 輸出（彩色）
```
2025-01-15 14:40:23 | INFO     | crawlers.quote.twse_daily:88 | [TWSEDailyQuoteCrawler] Starting...
2025-01-15 14:41:05 | SUCCESS  | crawlers.base.base_crawler:45 | [TWSEDailyQuoteCrawler] Done. 956 records in 41823ms
2025-01-15 15:30:12 | WARNING  | monitor.alert:62 | [AlertManager] MOPSNewsCrawler failed (1/3): Connection timeout
2025-01-15 15:45:12 | CRITICAL | monitor.alert:78 | [ALERT] ⚠️ 爬蟲告警：MOPSNewsCrawler 連續失敗 3 次
```

### 告警訊息範例
```
爬蟲名稱：MOPSNewsCrawler
失敗次數：3 次（閾值：3）
最後錯誤：HTTPStatusError: 503 Service Unavailable
時間：2025-01-15 15:45:12

請檢查 crawler_logs 表或服務日誌。
```

---

## 驗收檢查

| 項目 | 測試方式 | 預期結果 |
|------|---------|---------|
| Log 啟動 | `uv run python main.py` | console 顯示彩色 log |
| 日誌檔案 | 查看 `logs/` 目錄 | 建立當日 log 檔案 |
| 輪替 | 等待午夜 or mock | 新 log 檔建立，舊的壓縮 |
| 失敗計數 | `alert_manager.record_failure()` 3 次 | 第 3 次觸發告警 |
| 成功重置 | 失敗後呼叫 `record_success()` | 計數器歸零 |
| Slack 告警 | 設定 SLACK_WEBHOOK_URL | Slack 收到訊息 |

---

## 爬蟲服務完成後總覽（C-10 完成）

| 類別 | 模組 | 說明 |
|------|------|------|
| 基礎 | C-01 ~ C-03 | 專案、DB、BaseCrawler |
| Pipeline | C-04 ~ C-05 | 清洗、驗證、寫入、新聞工具 |
| 行情爬蟲 | C-06 | 8 支（TWSE/TPEX 行情、法人、融資券、類股）|
| 新聞爬蟲 | C-07 | 5 支（MOPS、鉅亨、Yahoo、MoneyDJ、證交所）|
| 排程 | C-08 | 15 個 cron job |
| 補爬 | C-09 | CLI 工具 + 歷史回填腳本 |
| 監控 | C-10 | loguru 日誌 + 告警機制 |

---

## 注意事項
- `enqueue=True` 讓 loguru 非同步寫入，不阻塞爬蟲主線程
- SMTP 告警需要 mail server（簡單設定可用 `localhost:25` 或 Gmail SMTP）
- Slack 告警更即時，建議作為主要告警管道
- `_alerted` set 避免同一爬蟲在修復前重複告警（只告警一次）


---

## 統計總覽

| 服務 | Agent 數 | 說明 |
|------|---------|------|
| 後端 A（Stock API） | 11 個 | A-01 ~ A-11，共 17 支 API |
| 後端 B（Auth Service） | 8 個 | B-01 ~ B-08，共 14 支 API |
| 後端 C（Crawler Service） | 10 個 | C-01 ~ C-10，8 支行情爬蟲 + 5 支新聞爬蟲 |
| **合計** | **29 個** | |

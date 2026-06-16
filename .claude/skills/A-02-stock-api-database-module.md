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
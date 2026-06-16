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
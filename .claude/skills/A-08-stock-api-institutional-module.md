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
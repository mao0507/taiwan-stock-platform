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
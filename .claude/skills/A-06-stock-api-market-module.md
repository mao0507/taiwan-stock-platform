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
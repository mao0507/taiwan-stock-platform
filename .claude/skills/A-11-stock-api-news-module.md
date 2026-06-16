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
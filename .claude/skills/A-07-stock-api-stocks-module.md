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
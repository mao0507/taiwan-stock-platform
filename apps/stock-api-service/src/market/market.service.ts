import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MarketIndexEntity } from '@/common/database/entities/market-index.entity';
import { SectorPerformanceEntity } from '@/common/database/entities/sector-performance.entity';
import { StockEntity } from '@/common/database/entities/stock.entity';
import { DailyQuoteEntity } from '@/common/database/entities/daily-quote.entity';
import { MarketHistoryQueryDto } from './dto/market-history.dto';

@Injectable()
export class MarketService {
  constructor(
    @InjectRepository(MarketIndexEntity)
    private marketIndexRepo: Repository<MarketIndexEntity>,

    @InjectRepository(SectorPerformanceEntity)
    private sectorRepo: Repository<SectorPerformanceEntity>,

    @InjectRepository(StockEntity)
    private stockRepo: Repository<StockEntity>,

    @InjectRepository(DailyQuoteEntity)
    private quoteRepo: Repository<DailyQuoteEntity>,
  ) {}

  async getSectorStocks(sector: string) {
    const latest = await this.quoteRepo
      .createQueryBuilder('q')
      .select('MAX(q.date)', 'date')
      .getRawOne<{ date: string }>();
    const date = latest?.date ?? null;
    if (!date) return { sector, date: null, stocks: [] };

    const rows = await this.stockRepo
      .createQueryBuilder('s')
      .leftJoin(DailyQuoteEntity, 'q', 'q.stockId = s.id AND q.date = :date', { date })
      .select([
        's.id AS "stockId"',
        's.name AS "stockName"',
        'q.close AS "close"',
        'q.changePct AS "changePct"',
        'q.value AS "value"',
      ])
      .where('s.sector = :sector', { sector })
      .andWhere('s.isActive = true')
      .orderBy('q.change_pct', 'DESC', 'NULLS LAST')
      .getRawMany<{
        stockId: string; stockName: string;
        close: string | null; changePct: string | null; value: string | null;
      }>();

    return {
      sector,
      date,
      stocks: rows.map((r) => ({
        stockId: r.stockId,
        stockName: r.stockName,
        close: r.close != null ? Number(r.close) : null,
        changePct: r.changePct != null ? Number(r.changePct) : null,
        value: r.value != null ? Number(r.value) : null,
      })),
    };
  }

  async getOverview() {
    const [latest] = await this.marketIndexRepo.find({
      order: { date: 'DESC' },
      take: 1,
    });
    if (!latest) return null;

    // market_index 的漲跌家數含權證/ETF（全證券）。個股平台改用 daily_quotes 的個股家數。
    const counts = await this.quoteRepo
      .createQueryBuilder('q')
      .select([
        'COUNT(*) FILTER (WHERE q.change > 0) AS "up"',
        'COUNT(*) FILTER (WHERE q.change < 0) AS "down"',
        'COUNT(*) FILTER (WHERE q.change = 0) AS "flat"',
      ])
      .where('q.date = :date', { date: latest.date })
      .getRawOne<{ up: string; down: string; flat: string }>();

    return {
      date: latest.date,
      taiexClose: Number(latest.taiexClose),
      taiexChange: Number(latest.taiexChange),
      taiexChangePct: Number(latest.taiexChangePct),
      totalValue: Number(latest.totalValue),
      totalVolume: Number(latest.totalVolume),
      upCount: counts ? Number(counts.up) : latest.upCount,
      downCount: counts ? Number(counts.down) : latest.downCount,
      flatCount: counts ? Number(counts.flat) : latest.flatCount,
      limitUpCount: latest.limitUpCount,
      limitDownCount: latest.limitDownCount,
      taiexOpen: latest.taiexOpen !== null ? Number(latest.taiexOpen) : null,
      taiexHigh: latest.taiexHigh !== null ? Number(latest.taiexHigh) : null,
      taiexLow: latest.taiexLow !== null ? Number(latest.taiexLow) : null,
      taiexPrevClose: latest.taiexPrevClose !== null ? Number(latest.taiexPrevClose) : null,
    };
  }

  async getHeatmap() {
    const latestDate = await this.sectorRepo
      .createQueryBuilder('s')
      .select('MAX(s.date)', 'date')
      .getRawOne<{ date: string }>();

    if (!latestDate?.date) return { date: null, sectors: [] };

    const sectors = await this.sectorRepo
      .createQueryBuilder('s')
      .where('s.date = :date', { date: latestDate.date })
      .andWhere("s.sectorName LIKE '%類指數'")
      .orderBy('s.changePct', 'DESC')
      .getMany();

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

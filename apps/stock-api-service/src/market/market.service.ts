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

  async getOverview() {
    const [latest] = await this.marketIndexRepo.find({
      order: { date: 'DESC' },
      take: 1,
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

  async getHeatmap() {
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

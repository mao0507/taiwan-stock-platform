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

  private async getLatestDate(): Promise<string | null> {
    const r = await this.marginRepo
      .createQueryBuilder('m')
      .select('MAX(m.date)', 'date')
      .getRawOne<{ date: string }>();
    return r?.date ?? null;
  }

  async getRanking(date: string | undefined, order: string, market: string, limit: number) {
    const targetDate = date ?? await this.getLatestDate();
    if (!targetDate) return [];

    const orderDir = order === 'increase' ? 'DESC' : 'ASC';

    const qb = this.marginRepo
      .createQueryBuilder('m')
      .innerJoin(StockEntity, 's', 's.id = m.stockId AND s.isActive = true')
      .leftJoin(DailyQuoteEntity, 'q', 'q.stockId = m.stockId AND q.date = m.date')
      .select([
        'm.stockId AS "stockId"',
        's.name AS "stockName"',
        's.market AS "market"',
        'm.marginBalance AS "marginBalance"',
        'm.marginChange AS "marginChange"',
        'q.close AS "latestClose"',
      ])
      .where('m.date = :date', { date: targetDate })
      .orderBy('m.marginChange', orderDir as 'ASC' | 'DESC')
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

  async getHighRatio(threshold: number, market: string, limit: number) {
    const targetDate = await this.getLatestDate();
    if (!targetDate) return [];

    const qb = this.marginRepo
      .createQueryBuilder('m')
      .innerJoin(StockEntity, 's', 's.id = m.stockId AND s.isActive = true')
      .leftJoin(DailyQuoteEntity, 'q', 'q.stockId = m.stockId AND q.date = m.date')
      .select([
        'm.stockId AS "stockId"',
        's.name AS "stockName"',
        's.market AS "market"',
        'm.marginBalance AS "marginBalance"',
        'm.shortBalance AS "shortBalance"',
        'q.close AS "latestClose"',
      ])
      .where('m.date = :date', { date: targetDate })
      .andWhere('m.marginBalance > 0')
      .andWhere(
        '(CAST(m.shortBalance AS FLOAT) / CAST(m.marginBalance AS FLOAT) * 100) >= :threshold',
        { threshold },
      )
      .orderBy('(CAST(m.shortBalance AS FLOAT) / CAST(m.marginBalance AS FLOAT))', 'DESC')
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

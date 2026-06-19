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

  async getRanking(
    date: string | undefined,
    market: string,
    type: string,
    order: string,
    limit: number,
  ) {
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
      .orderBy(`i.${netField}`, orderDir as 'ASC' | 'DESC')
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

  async getContinuous(days: number, direction: string, type: string, market: string) {
    const netField = this.getNetField(type as InstType);

    const latestDates = await this.instRepo
      .createQueryBuilder('i')
      .select('DISTINCT i.date', 'date')
      .orderBy('i.date', 'DESC')
      .limit(days)
      .getRawMany<{ date: string }>();

    if (latestDates.length < days) return [];

    const dateList = latestDates.map((d) => d.date);

    const qb = this.instRepo
      .createQueryBuilder('i')
      .innerJoin(StockEntity, 's', 's.id = i.stockId AND s.isActive = true')
      .select([
        'i.stockId AS "stockId"',
        's.name AS "stockName"',
        'i.date AS "date"',
        `i.${netField} AS "net"`,
      ])
      .where('i.date IN (:...dates)', { dates: dateList });

    if (market !== 'ALL') qb.andWhere('s.market = :market', { market });

    const rows = await qb.getRawMany<{
      stockId: string; stockName: string; date: string; net: string;
    }>();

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

    return result.sort((a, b) => Math.abs(b.totalNet) - Math.abs(a.totalNet));
  }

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

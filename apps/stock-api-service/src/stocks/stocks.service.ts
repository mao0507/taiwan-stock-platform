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

  async search(q: string, market: string, limit: number) {
    const qb = this.stockRepo
      .createQueryBuilder('s')
      .where('s.isActive = true')
      .limit(limit);

    if (market !== 'ALL') qb.andWhere('s.market = :market', { market });

    qb.andWhere('(s.id ILIKE :prefix OR s.name ILIKE :like)', {
      prefix: `${q}%`,
      like: `%${q}%`,
    });
    qb.orderBy(`CASE WHEN s.id ILIKE :prefix2 THEN 0 ELSE 1 END`, 'ASC', undefined)
      .addOrderBy('s.id', 'ASC');

    qb.setParameter('prefix2', `${q}%`);

    return qb.getMany();
  }

  async findOne(id: string) {
    const stock = await this.stockRepo.findOne({ where: { id, isActive: true } });
    if (!stock) throw new NotFoundException(`找不到股票代號 ${id}`);

    const latest = await this.quoteRepo.findOne({
      where: { stockId: id },
      order: { date: 'DESC' },
    });

    return { ...stock, latestQuote: latest ? this.mapQuote(latest) : null };
  }

  private mapQuote(r: DailyQuoteEntity) {
    const close = Number(r.close);
    const change = r.change != null ? Number(r.change) : null;
    return {
      date: String(r.date),
      open: Number(r.open),
      high: Number(r.high),
      low: Number(r.low),
      close,
      volume: Number(r.volume),
      value: Number(r.value),
      change,
      changePct: r.changePct != null ? Number(r.changePct) : null,
      transactionCount: r.transactionCount != null ? Number(r.transactionCount) : null,
      prevClose: change != null ? Math.round((close - change) * 100) / 100 : null,
    };
  }

  async getQuote(id: string, query: { interval?: string; from?: string; to?: string; limit?: number }) {
    await this.findOne(id);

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
      ratio: Number(r.marginBalance) > 0
        ? Math.round((Number(r.shortBalance) / Number(r.marginBalance)) * 10000) / 100
        : null,
    }));
  }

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

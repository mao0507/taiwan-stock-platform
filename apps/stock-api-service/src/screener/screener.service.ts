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
    const latestDate = await this.quoteRepo
      .createQueryBuilder('q')
      .select('MAX(q.date)', 'date')
      .getRawOne<{ date: string }>();

    if (!latestDate?.date) return { total: 0, items: [] };
    const date = latestDate.date;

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
      .limit(200);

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

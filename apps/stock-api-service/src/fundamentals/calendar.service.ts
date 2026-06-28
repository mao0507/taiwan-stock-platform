import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ExDividendCalendarEntity } from '@/common/database/entities/ex-dividend-calendar.entity';

@Injectable()
export class CalendarService {
  constructor(
    @InjectRepository(ExDividendCalendarEntity)
    private repo: Repository<ExDividendCalendarEntity>,
  ) {}

  async getExDividend(from?: string, to?: string) {
    const qb = this.repo
      .createQueryBuilder('e')
      .orderBy('e.exDate', 'ASC')
      .addOrderBy('e.stockId', 'ASC');
    if (from) qb.andWhere('e.exDate >= :from', { from });
    if (to) qb.andWhere('e.exDate <= :to', { to });
    const rows = await qb.getMany();
    return rows.map((r) => ({
      exDate: String(r.exDate),
      stockId: r.stockId,
      stockName: r.stockName,
      cashDividend: r.cashDividend != null ? Number(r.cashDividend) : null,
      stockDividendRatio: r.stockDividendRatio != null ? Number(r.stockDividendRatio) : null,
    }));
  }
}

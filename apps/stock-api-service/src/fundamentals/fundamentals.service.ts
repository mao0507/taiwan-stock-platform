import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MonthlyRevenueEntity } from '@/common/database/entities/monthly-revenue.entity';
import { FinancialStatementEntity } from '@/common/database/entities/financial-statement.entity';
import { DividendEntity } from '@/common/database/entities/dividend.entity';
import { ValuationEntity } from '@/common/database/entities/valuation.entity';
import { ShareholderDispersionEntity } from '@/common/database/entities/shareholder-dispersion.entity';
import { DailyQuoteEntity } from '@/common/database/entities/daily-quote.entity';
import { ETFHoldingEntity } from '@/common/database/entities/etf-holding.entity';

@Injectable()
export class FundamentalsService {
  constructor(
    @InjectRepository(MonthlyRevenueEntity) private revenueRepo: Repository<MonthlyRevenueEntity>,
    @InjectRepository(FinancialStatementEntity) private finRepo: Repository<FinancialStatementEntity>,
    @InjectRepository(DividendEntity) private divRepo: Repository<DividendEntity>,
    @InjectRepository(ValuationEntity) private valRepo: Repository<ValuationEntity>,
    @InjectRepository(ShareholderDispersionEntity) private dispRepo: Repository<ShareholderDispersionEntity>,
    @InjectRepository(DailyQuoteEntity) private quoteRepo: Repository<DailyQuoteEntity>,
    @InjectRepository(ETFHoldingEntity) private etfRepo: Repository<ETFHoldingEntity>,
  ) {}

  // 台股 ETF 代號以 00 開頭
  isEtf(stockId: string): boolean {
    return /^00/.test(stockId);
  }

  async getEtfHoldings(stockId: string) {
    if (!this.isEtf(stockId)) return { isEtf: false, holdings: [] };
    let rows = await this.etfRepo.find({
      where: { etfId: stockId }, order: { weight: 'DESC' },
    });
    if (!rows.length) {
      await this.crawlEtfOnDemand(stockId);
      rows = await this.etfRepo.find({ where: { etfId: stockId }, order: { weight: 'DESC' } });
    }
    return {
      isEtf: true,
      updatedDate: rows[0]?.updatedDate ? String(rows[0].updatedDate) : null,
      holdings: rows.map((r) => ({
        stockId: r.stockId,
        stockName: r.stockName,
        weight: r.weight != null ? Number(r.weight) : null,
        shares: r.shares != null ? Number(r.shares) : null,
      })),
    };
  }

  private async crawlEtfOnDemand(etfId: string): Promise<void> {
    const baseUrl = process.env['CRAWLER_INTERNAL_URL'];
    const key = process.env['INTERNAL_KEY'];
    if (!baseUrl || !key) return;
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 25000);
      await fetch(`${baseUrl}/internal/crawl-etf?etfId=${encodeURIComponent(etfId)}`, {
        method: 'POST', headers: { 'X-Internal-Key': key }, signal: ctrl.signal,
      });
      clearTimeout(timer);
    } catch {
      /* 失敗回空 */
    }
  }

  // 歷史稀疏（如僅最新一期）時，向 crawler 即時補抓 FinMind 多年歷史
  async ensureHistory(stockId: string): Promise<void> {
    const count = await this.revenueRepo.count({ where: { stockId } });
    if (count >= 6) return;
    const baseUrl = process.env['CRAWLER_INTERNAL_URL'];
    const key = process.env['INTERNAL_KEY'];
    if (!baseUrl || !key) return;
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 30000);
      await fetch(`${baseUrl}/internal/crawl-fundamentals?stockId=${encodeURIComponent(stockId)}`, {
        method: 'POST',
        headers: { 'X-Internal-Key': key },
        signal: ctrl.signal,
      });
      clearTimeout(timer);
    } catch {
      // 失敗 → 沿用現有快照
    }
  }

  async getRevenue(stockId: string, limit: number) {
    const rows = await this.revenueRepo.find({
      where: { stockId }, order: { yearMonth: 'DESC' }, take: limit,
    });
    return rows.reverse().map((r) => ({
      yearMonth: r.yearMonth,
      revenue: r.revenue != null ? Number(r.revenue) : null,
      momPct: r.momPct != null ? Number(r.momPct) : null,
      yoyPct: r.yoyPct != null ? Number(r.yoyPct) : null,
      cumYoyPct: r.cumYoyPct != null ? Number(r.cumYoyPct) : null,
    }));
  }

  async getFinancials(stockId: string, limit: number) {
    const rows = await this.finRepo
      .createQueryBuilder('f')
      .where('f.stockId = :stockId', { stockId })
      .orderBy('f.year', 'DESC').addOrderBy('f.quarter', 'DESC')
      .limit(limit)
      .getMany();
    return rows.reverse().map((r) => ({
      period: `${r.year}Q${r.quarter}`,
      revenue: num(r.revenue),
      grossMargin: pct(r.grossProfit, r.revenue),
      opMargin: pct(r.opIncome, r.revenue),
      netMargin: pct(r.netIncome, r.revenue),
      eps: r.eps != null ? Number(r.eps) : null,
    }));
  }

  async getDividends(stockId: string) {
    const rows = await this.divRepo.find({
      where: { stockId }, order: { dividendYear: 'DESC' }, take: 12,
    });
    return rows.map((r) => ({
      year: r.dividendYear,
      period: r.period,
      cash: r.cashDividend != null ? Number(r.cashDividend) : 0,
      stock: r.stockDividend != null ? Number(r.stockDividend) : 0,
    }));
  }

  async getValuation(stockId: string) {
    const latest = await this.valRepo.findOne({ where: { stockId }, order: { date: 'DESC' } });

    let pe = latest?.pe != null ? Number(latest.pe) : null;
    let pb = latest?.pb != null ? Number(latest.pb) : null;
    let dividendYield = latest?.dividendYield != null ? Number(latest.dividendYield) : null;
    const ttmEps = await this.getTtmEps(stockId);

    // BWIBBU 缺值（上櫃股、金融股、ETF）→ 以 close + EPS/股利自行計算
    if (pe == null || dividendYield == null) {
      const quote = await this.quoteRepo.findOne({ where: { stockId }, order: { date: 'DESC' } });
      const close = quote?.close != null ? Number(quote.close) : null;

      if (pe == null && close && ttmEps != null && ttmEps > 0) {
        pe = Math.round((close / ttmEps) * 100) / 100;
      }
      if (dividendYield == null && close) {
        const cash = await this.getLatestAnnualCash(stockId);
        if (cash != null && cash > 0) dividendYield = Math.round((cash / close) * 10000) / 100;
      }
    }

    const hist = await this.valRepo
      .createQueryBuilder('v')
      .select(['v.date AS "date"', 'v.pe AS "pe"'])
      .where('v.stockId = :stockId', { stockId })
      .andWhere('v.pe IS NOT NULL')
      .orderBy('v.date', 'DESC').limit(250)
      .getRawMany<{ date: string; pe: string }>();

    return {
      date: latest?.date ?? null,
      pe, pb, dividendYield,
      ttmEps: ttmEps != null ? Math.round(ttmEps * 100) / 100 : null,
      history: hist.reverse().map((h) => ({ date: h.date, pe: Number(h.pe) })),
    };
  }

  // 近四季 EPS 合計（TTM）
  private async getTtmEps(stockId: string): Promise<number | null> {
    const rows = await this.finRepo
      .createQueryBuilder('f')
      .select('f.eps', 'eps')
      .where('f.stockId = :stockId', { stockId })
      .andWhere('f.eps IS NOT NULL')
      .orderBy('f.year', 'DESC').addOrderBy('f.quarter', 'DESC')
      .limit(4)
      .getRawMany<{ eps: string }>();
    if (rows.length < 4) return null;
    return rows.reduce((s, r) => s + Number(r.eps), 0);
  }

  // 最近「有現金股利」的年度合計（同年多期相加，跳過配 0 的年度）
  private async getLatestAnnualCash(stockId: string): Promise<number | null> {
    const rows = await this.divRepo.find({ where: { stockId } });
    if (!rows.length) return null;
    const byYear = new Map<string, number>();
    for (const r of rows) {
      const cash = r.cashDividend != null ? Number(r.cashDividend) : 0;
      byYear.set(r.dividendYear, (byYear.get(r.dividendYear) ?? 0) + cash);
    }
    const years = [...byYear.entries()]
      .filter(([, c]) => c > 0)
      .sort((a, b) => b[0].localeCompare(a[0]));
    return years.length ? years[0]![1] : null;
  }

  async getHolders(stockId: string, limit: number) {
    const rows = await this.dispRepo.find({
      where: { stockId }, order: { date: 'DESC' }, take: limit,
    });
    return rows.reverse().map((r) => ({
      date: String(r.date),
      bigHolderPct: r.bigHolderPct != null ? Number(r.bigHolderPct) : null,
      bigHolderCount: r.bigHolderCount,
      totalHolders: r.totalHolders,
    }));
  }
}

function num(v: number | null): number | null {
  return v != null ? Number(v) : null;
}
function pct(part: number | null, whole: number | null): number | null {
  if (part == null || whole == null || Number(whole) === 0) return null;
  return Math.round((Number(part) / Number(whole)) * 10000) / 100;
}

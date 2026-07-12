import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MonthlyRevenueEntity } from '@/common/database/entities/monthly-revenue.entity';
import { FinancialStatementEntity } from '@/common/database/entities/financial-statement.entity';
import { BalanceSheetEntity } from '@/common/database/entities/balance-sheet.entity';
import { DividendEntity } from '@/common/database/entities/dividend.entity';
import { ValuationEntity } from '@/common/database/entities/valuation.entity';
import { ShareholderDispersionEntity } from '@/common/database/entities/shareholder-dispersion.entity';
import { DailyQuoteEntity } from '@/common/database/entities/daily-quote.entity';
import { ETFHoldingEntity } from '@/common/database/entities/etf-holding.entity';
import { ETFInfoEntity } from '@/common/database/entities/etf-info.entity';
import { StockEntity } from '@/common/database/entities/stock.entity';

@Injectable()
export class FundamentalsService {
  constructor(
    @InjectRepository(MonthlyRevenueEntity) private revenueRepo: Repository<MonthlyRevenueEntity>,
    @InjectRepository(FinancialStatementEntity) private finRepo: Repository<FinancialStatementEntity>,
    @InjectRepository(BalanceSheetEntity) private bsRepo: Repository<BalanceSheetEntity>,
    @InjectRepository(DividendEntity) private divRepo: Repository<DividendEntity>,
    @InjectRepository(ValuationEntity) private valRepo: Repository<ValuationEntity>,
    @InjectRepository(ShareholderDispersionEntity) private dispRepo: Repository<ShareholderDispersionEntity>,
    @InjectRepository(DailyQuoteEntity) private quoteRepo: Repository<DailyQuoteEntity>,
    @InjectRepository(ETFHoldingEntity) private etfRepo: Repository<ETFHoldingEntity>,
    @InjectRepository(ETFInfoEntity) private etfInfoRepo: Repository<ETFInfoEntity>,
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

    // 行業比重：成分股的 sector 聚合
    const indRaw = await this.etfRepo
      .createQueryBuilder('e')
      .leftJoin(StockEntity, 's', 's.id = e.stockId')
      .select('s.sector', 'sector')
      .addSelect('SUM(e.weight)', 'weight')
      .where('e.etfId = :id', { id: stockId })
      .groupBy('s.sector')
      .orderBy('SUM(e.weight)', 'DESC')
      .getRawMany<{ sector: string | null; weight: string }>();
    const industries = indRaw.map((r) => ({
      sector: r.sector ? r.sector.replace('類指數', '') : '其他',
      weight: Math.round(Number(r.weight) * 100) / 100,
    }));

    const info = await this.etfInfoRepo.findOne({ where: { etfId: stockId } });

    return {
      isEtf: true,
      updatedDate: rows[0]?.updatedDate ? String(rows[0].updatedDate) : null,
      info: info?.items ?? [],
      industries,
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
    // 資產負債表為後加資料集：既有股票營收已回補但 balance_sheets 空 → 仍需補抓
    const bsCount = await this.bsRepo.count({ where: { stockId } });
    if (count >= 6 && bsCount > 0) return;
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

  // 進階財務指標：費用率/業外/ROE/ROA/杜邦/週轉/合約負債 + 年度現金股利發放率
  async getMetrics(stockId: string) {
    const [finRows, bsRows] = await Promise.all([
      this.finRepo.find({ where: { stockId }, order: { year: 'ASC', quarter: 'ASC' } }),
      this.bsRepo.find({ where: { stockId }, order: { year: 'ASC', quarter: 'ASC' } }),
    ]);
    const bsByPeriod = new Map(bsRows.map((b) => [`${b.year}Q${b.quarter}`, b]));
    const bsPrev = (i: number, key: keyof BalanceSheetEntity, cur: BalanceSheetEntity | undefined) => {
      // 期初期末平均：前一季同科目；無前季退回當季值
      const prev = i > 0 ? bsByPeriod.get(`${finRows[i - 1]!.year}Q${finRows[i - 1]!.quarter}`) : undefined;
      const curV = cur?.[key] != null ? Number(cur[key]) : null;
      const prevV = prev?.[key] != null ? Number(prev[key]) : null;
      if (curV == null) return null;
      return prevV != null ? (curV + prevV) / 2 : curV;
    };

    const quarters = finRows.slice(-20).map((f) => {
      const i = finRows.indexOf(f);
      const bs = bsByPeriod.get(`${f.year}Q${f.quarter}`);
      const revenue = num(f.revenue);
      const netIncome = num(f.netIncome);
      const avgAssets = bsPrev(i, 'totalAssets', bs);
      const avgEquity = bsPrev(i, 'totalEquity', bs);
      const avgInv = bsPrev(i, 'inventories', bs);
      const avgAr = bsPrev(i, 'accountsReceivable', bs);
      const cogs = num(f.costOfGoodsSold);
      // 單季年化：損益項 ×4 對存量項
      const roe = netIncome != null && avgEquity ? round2((netIncome * 4 / avgEquity) * 100) : null;
      const roa = netIncome != null && avgAssets ? round2((netIncome * 4 / avgAssets) * 100) : null;
      const assetTurnover = revenue != null && avgAssets ? round2(revenue * 4 / avgAssets) : null;
      const equityMultiplier = avgAssets != null && avgEquity ? round2(avgAssets / avgEquity) : null;
      return {
        period: `${f.year}Q${f.quarter}`,
        opExpenseRatio: pct(f.opExpenses, f.revenue),
        nonOpToPretaxPct: pct(f.nonOpIncome, f.pretaxIncome),
        netMargin: pct(f.netIncome, f.revenue),
        roe,
        roa,
        assetTurnover,
        equityMultiplier,
        inventoryDays: avgInv != null && cogs ? Math.round(avgInv * 90 / cogs) : null,
        receivableDays: avgAr != null && revenue ? Math.round(avgAr * 90 / revenue) : null,
        contractLiabToRevenuePct:
          bs?.contractLiabilities != null && revenue
            ? round2((Number(bs.contractLiabilities) / (revenue * 4)) * 100)
            : null,
      };
    });

    // 年度現金股利發放率 = 現金股利(所屬年度合計) / 該年度 EPS 合計
    const divRows = await this.divRepo.find({ where: { stockId } });
    const cashByRocYear = new Map<number, number>();
    for (const d of divRows) {
      const roc = Number(d.dividendYear);
      if (!Number.isFinite(roc)) continue;
      const cash = d.cashDividend != null ? Number(d.cashDividend) : 0;
      cashByRocYear.set(roc, (cashByRocYear.get(roc) ?? 0) + cash);
    }
    const epsByYear = new Map<number, { eps: number; quarters: number }>();
    for (const f of finRows) {
      if (f.eps == null) continue;
      const cur = epsByYear.get(f.year) ?? { eps: 0, quarters: 0 };
      epsByYear.set(f.year, { eps: cur.eps + Number(f.eps), quarters: cur.quarters + 1 });
    }
    const payouts = [...cashByRocYear.entries()]
      .map(([roc, cash]) => {
        const fin = epsByYear.get(roc + 1911);
        const eps = fin && fin.quarters === 4 ? round2(fin.eps) : null;
        return {
          year: String(roc),
          cashDividend: round2(cash),
          eps,
          payoutPct: eps != null && eps > 0 && cash > 0 ? round2((cash / eps) * 100) : null,
        };
      })
      .filter((p) => p.cashDividend > 0)
      .sort((a, b) => b.year.localeCompare(a.year))
      .slice(0, 10);

    return { quarters, payouts };
  }

  async getDividends(stockId: string) {
    const rows = await this.divRepo.find({
      where: { stockId }, order: { dividendYear: 'DESC', period: 'DESC' }, take: 48,
    });

    // 載入收盤序列以判斷填息
    const closesRaw = await this.quoteRepo
      .createQueryBuilder('q')
      .select(`TO_CHAR(q.date, 'YYYY-MM-DD')`, 'date')
      .addSelect('q.close', 'close')
      .where('q.stockId = :id', { id: stockId })
      .orderBy('q.date', 'ASC')
      .getRawMany<{ date: string; close: string }>();
    const closes = closesRaw.map((c) => ({ date: c.date, close: Number(c.close) }));

    return rows.map((r) => {
      const exDate = r.exDividendDate ? String(r.exDividendDate).slice(0, 10) : null;
      const fill = exDate ? this.calcFill(closes, exDate) : null;
      return {
        year: r.dividendYear,
        period: r.period,
        cash: r.cashDividend != null ? Number(r.cashDividend) : 0,
        stock: r.stockDividend != null ? Number(r.stockDividend) : 0,
        exDate,
        refPrice: fill?.refPrice ?? null,
        filled: fill?.filled ?? null,
        fillDays: fill?.fillDays ?? null,
        gapPct: fill?.gapPct ?? null,
      };
    });
  }

  // 填息：除息後收盤漲回除息前收盤即為填息
  private calcFill(closes: { date: string; close: number }[], exDate: string) {
    const exIdx = closes.findIndex((c) => c.date >= exDate);
    if (exIdx <= 0) return null;
    const refPrice = Math.round(closes[exIdx - 1]!.close * 100) / 100;
    for (let i = exIdx; i < closes.length; i++) {
      if (closes[i]!.close >= refPrice) {
        return { refPrice, filled: true, fillDays: i - exIdx + 1, gapPct: null };
      }
    }
    const last = closes[closes.length - 1]?.close ?? refPrice;
    return {
      refPrice,
      filled: false,
      fillDays: null,
      gapPct: Math.round(((last - refPrice) / refPrice) * 10000) / 100,
    };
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
function round2(v: number): number {
  return Math.round(v * 100) / 100;
}
function pct(part: number | null, whole: number | null): number | null {
  if (part == null || whole == null || Number(whole) === 0) return null;
  return Math.round((Number(part) / Number(whole)) * 10000) / 100;
}

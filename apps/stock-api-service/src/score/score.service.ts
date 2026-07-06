import { Injectable } from '@nestjs/common';
import { FundamentalsService } from '@/fundamentals/fundamentals.service';

// 各子項權重（合計 100），方便日後調整
const WEIGHTS = {
  growth: 25,
  profitability: 25,
  dividend: 15,
  valuation: 20,
  holders: 15,
};

const NEUTRAL = 50;

export interface ScoreBreakdownItem {
  label: string;
  score: number;
  weight: number;
}

@Injectable()
export class ScoreService {
  constructor(private readonly fundamentalsService: FundamentalsService) {}

  async getScore(stockId: string) {
    const [revenue, financials, dividends, valuation, holders] = await Promise.all([
      this.fundamentalsService.getRevenue(stockId, 12),
      this.fundamentalsService.getFinancials(stockId, 8),
      this.fundamentalsService.getDividends(stockId),
      this.fundamentalsService.getValuation(stockId),
      this.fundamentalsService.getHolders(stockId, 8),
    ]);

    const breakdown: ScoreBreakdownItem[] = [
      { label: '成長性（營收YoY）', score: this.scoreGrowth(revenue), weight: WEIGHTS.growth },
      { label: '獲利性（淨利率）', score: this.scoreProfitability(financials), weight: WEIGHTS.profitability },
      { label: '股利穩定度', score: this.scoreDividend(dividends), weight: WEIGHTS.dividend },
      { label: '估值（本益比）', score: this.scoreValuation(valuation), weight: WEIGHTS.valuation },
      { label: '大股東集中度趨勢', score: this.scoreHolders(holders), weight: WEIGHTS.holders },
    ];

    const totalWeight = breakdown.reduce((s, b) => s + b.weight, 0);
    const composite = Math.round(
      breakdown.reduce((s, b) => s + (b.score * b.weight) / totalWeight, 0)
    );

    return {
      stockId,
      composite,
      grade: this.toGrade(composite),
      breakdown,
    };
  }

  private clamp(v: number, min = 0, max = 100): number {
    return Math.min(max, Math.max(min, v));
  }

  private scoreGrowth(revenue: Awaited<ReturnType<FundamentalsService['getRevenue']>>): number {
    const recent = revenue.slice(-3).map((r) => r.yoyPct).filter((v): v is number => v != null);
    if (recent.length === 0) return NEUTRAL;
    const avgYoy = recent.reduce((s, v) => s + v, 0) / recent.length;
    return this.clamp(((avgYoy + 20) / 40) * 100);
  }

  private scoreProfitability(financials: Awaited<ReturnType<FundamentalsService['getFinancials']>>): number {
    const latest = financials[financials.length - 1];
    if (!latest || latest.netMargin == null) return NEUTRAL;
    return this.clamp((latest.netMargin / 15) * 100);
  }

  private scoreDividend(dividends: Awaited<ReturnType<FundamentalsService['getDividends']>>): number {
    if (dividends.length === 0) return NEUTRAL;
    const byYear = new Map<string, number>();
    for (const d of dividends) {
      byYear.set(d.year, (byYear.get(d.year) ?? 0) + d.cash);
    }
    const years = [...byYear.values()];
    const paidYears = years.filter((c) => c > 0).length;
    return this.clamp((paidYears / years.length) * 100);
  }

  private scoreValuation(valuation: Awaited<ReturnType<FundamentalsService['getValuation']>>): number {
    if (valuation.pe == null || valuation.pe <= 0) return NEUTRAL;
    // PE 越低分數越高：<=10 → 100, >=30 → 0
    return this.clamp(100 - ((valuation.pe - 10) / 20) * 100);
  }

  private scoreHolders(holders: Awaited<ReturnType<FundamentalsService['getHolders']>>): number {
    const withPct = holders.filter((h) => h.bigHolderPct != null);
    if (withPct.length < 2) return NEUTRAL;
    const first = withPct[0]!.bigHolderPct!;
    const latest = withPct[withPct.length - 1]!.bigHolderPct!;
    return this.clamp(NEUTRAL + (latest - first) * 5);
  }

  private toGrade(composite: number): 'A' | 'B' | 'C' | 'D' | 'F' {
    if (composite >= 85) return 'A';
    if (composite >= 70) return 'B';
    if (composite >= 55) return 'C';
    if (composite >= 40) return 'D';
    return 'F';
  }
}

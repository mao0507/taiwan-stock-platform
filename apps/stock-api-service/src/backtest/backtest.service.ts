import { Injectable, BadRequestException } from '@nestjs/common';
import { StocksService } from '@/stocks/stocks.service';
import { BacktestQueryDto } from './dto/backtest.dto';

interface QuoteRow {
  date: string;
  open: number;
  close: number;
}

export interface Trade {
  entryDate: string;
  entryPrice: number;
  exitDate: string;
  exitPrice: number;
  returnPct: number;
}

function sma(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = [];
  for (let i = 0; i < values.length; i++) {
    if (i < period - 1) { out.push(null); continue; }
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += values[j]!;
    out.push(sum / period);
  }
  return out;
}

@Injectable()
export class BacktestService {
  constructor(private readonly stocksService: StocksService) {}

  async run(dto: BacktestQueryDto) {
    const fastPeriod = dto.fastPeriod ?? 5;
    const slowPeriod = dto.slowPeriod ?? 20;
    if (fastPeriod >= slowPeriod) {
      throw new BadRequestException('快線天數必須小於慢線天數');
    }

    const rows = (await this.stocksService.getQuote(dto.stockId, {
      interval: 'daily',
      from: dto.from,
      to: dto.to,
      limit: 5000,
    })) as QuoteRow[];

    const closes = rows.map((r) => r.close);
    const fast = sma(closes, fastPeriod);
    const slow = sma(closes, slowPeriod);

    // 策略：快線上穿慢線（黃金交叉）於次日開盤進場；下穿（死亡交叉）於次日開盤出場
    // 次日開盤成交是為了避免用同一根 K 棒的收盤價訊號回頭買在收盤價的 look-ahead bias
    const trades: Trade[] = [];
    let entry: { date: string; price: number } | null = null;

    for (let i = slowPeriod; i < rows.length - 1; i++) {
      const prevFast = fast[i - 1];
      const prevSlow = slow[i - 1];
      const curFast = fast[i];
      const curSlow = slow[i];
      if (prevFast == null || prevSlow == null || curFast == null || curSlow == null) continue;

      const goldenCross = prevFast <= prevSlow && curFast > curSlow;
      const deathCross = prevFast >= prevSlow && curFast < curSlow;
      const nextBar = rows[i + 1]!;

      if (!entry && goldenCross) {
        entry = { date: nextBar.date, price: nextBar.open };
      } else if (entry && deathCross) {
        const returnPct = Math.round(((nextBar.open - entry.price) / entry.price) * 10000) / 100;
        trades.push({
          entryDate: entry.date, entryPrice: entry.price,
          exitDate: nextBar.date, exitPrice: nextBar.open,
          returnPct,
        });
        entry = null;
      }
    }

    // 期末仍在場：以最後一筆收盤價強制平倉，計入績效
    if (entry && rows.length > 0) {
      const last = rows[rows.length - 1]!;
      const returnPct = Math.round(((last.close - entry.price) / entry.price) * 10000) / 100;
      trades.push({
        entryDate: entry.date, entryPrice: entry.price,
        exitDate: last.date, exitPrice: last.close,
        returnPct,
      });
    }

    const winCount = trades.filter((t) => t.returnPct > 0).length;
    const winRate = trades.length ? Math.round((winCount / trades.length) * 10000) / 100 : 0;

    let equity = 1;
    const equityCurve: number[] = [equity];
    for (const t of trades) {
      equity *= 1 + t.returnPct / 100;
      equityCurve.push(equity);
    }
    const totalReturnPct = Math.round((equity - 1) * 10000) / 100;

    let peak = equityCurve[0]!;
    let maxDrawdown = 0;
    for (const e of equityCurve) {
      if (e > peak) peak = e;
      const drawdown = (e - peak) / peak;
      if (drawdown < maxDrawdown) maxDrawdown = drawdown;
    }
    const maxDrawdownPct = Math.round(maxDrawdown * 10000) / 100;
    const initialCapital = dto.initialCapital ?? 1_000_000;
    const finalCapital = Math.round(initialCapital * equity);

    return {
      stockId: dto.stockId,
      from: dto.from ?? null,
      to: dto.to ?? null,
      fastPeriod, slowPeriod,
      trades,
      tradeCount: trades.length,
      winRate,
      totalReturnPct,
      maxDrawdownPct,
      finalCapital,
    };
  }
}

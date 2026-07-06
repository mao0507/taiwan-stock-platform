import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BrokerTradingEntity } from '@/common/database/entities/broker-trading.entity';
import { BrokerTradingDetailEntity } from '@/common/database/entities/broker-trading-detail.entity';
import { BrokerGroupTagEntity } from '@/common/database/entities/broker-group-tag.entity';
import { StockEntity } from '@/common/database/entities/stock.entity';
import {
  BrokerItemDto,
  BrokerRankingResponseDto,
  BrokerOverviewResponseDto,
  BrokerOverviewRowDto,
  BrokerLeaderboardResponseDto,
  BrokerLeaderItemDto,
  BrokerDetailResponseDto,
  BrokerProfileResponseDto,
  BrokerStreakResponseDto,
  BrokerConcentrationResponseDto,
} from './dto/broker.dto';

const OVERVIEW_TOP = 3;

@Injectable()
export class BrokerService {
  constructor(
    @InjectRepository(BrokerTradingEntity)
    private brokerRepo: Repository<BrokerTradingEntity>,
    @InjectRepository(BrokerTradingDetailEntity)
    private detailRepo: Repository<BrokerTradingDetailEntity>,
    @InjectRepository(BrokerGroupTagEntity)
    private tagRepo: Repository<BrokerGroupTagEntity>,
    @InjectRepository(StockEntity)
    private stockRepo: Repository<StockEntity>,
  ) {}

  private async getTagMap(brokerNames: string[]): Promise<Map<string, string>> {
    if (brokerNames.length === 0) return new Map();
    const rows = await this.tagRepo.find({ where: brokerNames.map((brokerName) => ({ brokerName })) });
    return new Map(rows.map((r) => [r.brokerName, r.tag]));
  }

  private async getGlobalLatestDate(): Promise<string | null> {
    const r = await this.brokerRepo
      .createQueryBuilder('b')
      .select('MAX(b.date)', 'date')
      .getRawOne<{ date: string }>();
    return r?.date ?? null;
  }

  async getOverview(): Promise<BrokerOverviewResponseDto> {
    const date = await this.getGlobalLatestDate();
    if (!date) return { date: null, rows: [] };

    const rows = await this.brokerRepo
      .createQueryBuilder('b')
      .leftJoin(StockEntity, 's', 's.id = b.stockId')
      .select([
        'b.stockId AS "stockId"',
        's.name AS "stockName"',
        'b.brokerName AS "brokerName"',
        'b.net AS "net"',
      ])
      .where('b.date = :date', { date })
      .getRawMany<{ stockId: string; stockName: string | null; brokerName: string; net: string }>();

    interface Acc {
      stockId: string;
      stockName: string;
      brokerCount: number;
      buys: BrokerLeaderItemDto[];
      sells: BrokerLeaderItemDto[];
    }
    const byStock = new Map<string, Acc>();
    for (const r of rows) {
      const net = Number(r.net);
      const acc =
        byStock.get(r.stockId) ??
        { stockId: r.stockId, stockName: r.stockName ?? r.stockId, brokerCount: 0, buys: [], sells: [] };
      acc.brokerCount += 1;
      if (net > 0) acc.buys.push({ brokerName: r.brokerName, net });
      else if (net < 0) acc.sells.push({ brokerName: r.brokerName, net });
      byStock.set(r.stockId, acc);
    }

    const rowsPreTag: BrokerOverviewRowDto[] = [...byStock.values()].map((acc) => ({
      stockId: acc.stockId,
      stockName: acc.stockName,
      brokerCount: acc.brokerCount,
      topBuy: acc.buys.sort((a, b) => b.net - a.net).slice(0, OVERVIEW_TOP),
      topSell: acc.sells.sort((a, b) => a.net - b.net).slice(0, OVERVIEW_TOP),
    }));

    const allNames = rowsPreTag.flatMap((r) => [...r.topBuy, ...r.topSell].map((i) => i.brokerName));
    const tagMap = await this.getTagMap([...new Set(allNames)]);
    const withTag = (item: BrokerLeaderItemDto) => ({ ...item, tag: tagMap.get(item.brokerName) ?? null });
    const result: BrokerOverviewRowDto[] = rowsPreTag.map((r) => ({
      ...r,
      topBuy: r.topBuy.map(withTag),
      topSell: r.topSell.map(withTag),
    }));

    result.sort((a, b) => (b.topBuy[0]?.net ?? 0) - (a.topBuy[0]?.net ?? 0));
    return { date, rows: result };
  }

  async getLeaderboard(limit: number): Promise<BrokerLeaderboardResponseDto> {
    const date = await this.getGlobalLatestDate();
    if (!date) return { date: null, topBuy: [], topSell: [] };

    // 跨所有追蹤股，依券商加總買賣超
    const rows = await this.brokerRepo
      .createQueryBuilder('b')
      .select([
        'b.brokerName AS "brokerName"',
        'SUM(b.net) AS "net"',
        'COUNT(DISTINCT b.stockId) AS "stockCount"',
      ])
      .where('b.date = :date', { date })
      .groupBy('b.brokerName')
      .getRawMany<{ brokerName: string; net: string; stockCount: string }>();

    const tagMap = await this.getTagMap(rows.map((r) => r.brokerName));
    const mapped = rows.map((r) => ({
      brokerName: r.brokerName,
      net: Number(r.net),
      stockCount: Number(r.stockCount),
      tag: tagMap.get(r.brokerName) ?? null,
    }));

    return {
      date,
      topBuy: mapped
        .filter((r) => r.net > 0)
        .sort((a, b) => b.net - a.net)
        .slice(0, limit),
      topSell: mapped
        .filter((r) => r.net < 0)
        .sort((a, b) => a.net - b.net)
        .slice(0, limit),
    };
  }

  async getByBroker(brokerName: string): Promise<BrokerProfileResponseDto> {
    const date = await this.getGlobalLatestDate();
    if (!date) return { brokerName, date: null, buys: [], sells: [], history: [] };

    // 最新日：該分點在各股的進出
    const rows = await this.brokerRepo
      .createQueryBuilder('b')
      .leftJoin(StockEntity, 's', 's.id = b.stockId')
      .select([
        'b.stockId AS "stockId"',
        's.name AS "stockName"',
        'b.buy AS "buy"',
        'b.sell AS "sell"',
        'b.net AS "net"',
      ])
      .where('b.brokerName = :brokerName', { brokerName })
      .andWhere('b.date = :date', { date })
      .getRawMany<{ stockId: string; stockName: string | null; buy: string; sell: string; net: string }>();

    const stocks = rows.map((r) => ({
      stockId: r.stockId,
      stockName: r.stockName ?? r.stockId,
      buy: Number(r.buy),
      sell: Number(r.sell),
      net: Number(r.net),
    }));

    // 近期：該分點每日跨股淨額（近 30 個交易日）
    const hist = await this.brokerRepo
      .createQueryBuilder('b')
      .select(['b.date AS "date"', 'SUM(b.net) AS "net"'])
      .where('b.brokerName = :brokerName', { brokerName })
      .groupBy('b.date')
      .orderBy('b.date', 'DESC')
      .limit(30)
      .getRawMany<{ date: string; net: string }>();

    const tagMap = await this.getTagMap([brokerName]);

    return {
      brokerName,
      tag: tagMap.get(brokerName) ?? null,
      date,
      buys: stocks.filter((s) => s.net > 0).sort((a, b) => b.net - a.net),
      sells: stocks.filter((s) => s.net < 0).sort((a, b) => a.net - b.net),
      history: hist
        .map((h) => ({ date: h.date, net: Number(h.net) }))
        .reverse(),
    };
  }

  async getDetail(
    stockId: string,
    brokerName: string,
    date: string | undefined,
  ): Promise<BrokerDetailResponseDto> {
    const targetDate = date ?? (await this.getStockLatestDate(stockId));
    if (!targetDate) return { stockId, brokerName, date: null, levels: [] };

    const rows = await this.detailRepo
      .createQueryBuilder('d')
      .select([
        'd.price AS "price"',
        'd.buy AS "buy"',
        'd.sell AS "sell"',
      ])
      .where('d.stockId = :stockId', { stockId })
      .andWhere('d.brokerName = :brokerName', { brokerName })
      .andWhere('d.date = :date', { date: targetDate })
      .orderBy('d.price', 'ASC')
      .getRawMany<{ price: string; buy: string; sell: string }>();

    return {
      stockId,
      brokerName,
      date: targetDate,
      levels: rows.map((r) => ({
        price: Number(r.price),
        buy: Number(r.buy),
        sell: Number(r.sell),
      })),
    };
  }

  private async getStockLatestDate(stockId: string): Promise<string | null> {
    const r = await this.brokerRepo
      .createQueryBuilder('b')
      .select('MAX(b.date)', 'date')
      .where('b.stockId = :stockId', { stockId })
      .getRawOne<{ date: string }>();
    return r?.date ?? null;
  }

  // 呼叫 crawler-service 即時爬該股分點。失敗不拋錯（回空榜即可）。
  private async crawlOnDemand(stockId: string): Promise<void> {
    const baseUrl = process.env['CRAWLER_INTERNAL_URL'];
    const key = process.env['INTERNAL_KEY'];
    if (!baseUrl || !key) return;
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 30000);
      await fetch(`${baseUrl}/internal/crawl-broker?stockId=${encodeURIComponent(stockId)}`, {
        method: 'POST',
        headers: { 'X-Internal-Key': key },
        signal: ctrl.signal,
      });
      clearTimeout(timer);
    } catch {
      // 逾時或失敗 → 無資料，回空榜
    }
  }

  async getRanking(
    stockId: string,
    date: string | undefined,
    limit: number,
  ): Promise<BrokerRankingResponseDto> {
    let targetDate = date ?? (await this.getStockLatestDate(stockId));

    // 查無資料 → 即時爬取該股一次（非追蹤股的冷門股）
    if (!targetDate && !date) {
      await this.crawlOnDemand(stockId);
      targetDate = await this.getStockLatestDate(stockId);
    }

    if (!targetDate) {
      return { stockId, date: null, topBuy: [], topSell: [] };
    }

    const base = () =>
      this.brokerRepo
        .createQueryBuilder('b')
        .select([
          'b.brokerName AS "brokerName"',
          'b.buy AS "buy"',
          'b.sell AS "sell"',
          'b.net AS "net"',
        ])
        .where('b.stockId = :stockId', { stockId })
        .andWhere('b.date = :date', { date: targetDate })
        .limit(limit);

    const [buyRows, sellRows] = await Promise.all([
      base().orderBy('b.net', 'DESC').getRawMany<RawBroker>(),
      base().orderBy('b.net', 'ASC').getRawMany<RawBroker>(),
    ]);

    const tagMap = await this.getTagMap([...buyRows, ...sellRows].map((r) => r.brokerName));
    const withTag = (r: RawBroker) => ({ ...toItem(r), tag: tagMap.get(r.brokerName) ?? null });

    return {
      stockId,
      date: targetDate,
      topBuy: buyRows.map(withTag).filter((r) => r.net > 0),
      topSell: sellRows.map(withTag).filter((r) => r.net < 0),
    };
  }

  // 連續買超/賣超天數：由新到舊掃描，net 正負號一致視為延續，遇 0 或變號即斷
  async getStreak(stockId: string, brokerName: string): Promise<BrokerStreakResponseDto> {
    const rows = await this.brokerRepo.find({
      where: { stockId, brokerName },
      order: { date: 'DESC' },
      take: 60,
    });

    if (rows.length === 0) {
      return { stockId, brokerName, currentStreak: 0, direction: 'none', streakStartDate: null };
    }

    const firstNet = Number(rows[0]!.net);
    if (firstNet === 0) {
      return { stockId, brokerName, currentStreak: 0, direction: 'none', streakStartDate: null };
    }
    const direction: 'buy' | 'sell' = firstNet > 0 ? 'buy' : 'sell';

    let streak = 0;
    let streakStartDate: string | null = null;
    for (const row of rows) {
      const net = Number(row.net);
      const sameDirection = direction === 'buy' ? net > 0 : net < 0;
      if (!sameDirection) break;
      streak += 1;
      streakStartDate = String(row.date);
    }

    return { stockId, brokerName, currentStreak: streak, direction, streakStartDate };
  }

  // 前 N 大分點集中度：前 N 大買賣量合計 / 全分點買賣量合計
  async getConcentration(
    stockId: string,
    date: string | undefined,
    topN: number,
  ): Promise<BrokerConcentrationResponseDto> {
    const targetDate = date ?? (await this.getStockLatestDate(stockId));
    if (!targetDate) {
      return { stockId, date: null, topN, concentrationPct: 0, totalVolume: 0 };
    }

    const rows = await this.brokerRepo
      .createQueryBuilder('b')
      .select(['b.brokerName AS "brokerName"', '(b.buy + b.sell) AS "volume"'])
      .where('b.stockId = :stockId', { stockId })
      .andWhere('b.date = :date', { date: targetDate })
      .orderBy('(b.buy + b.sell)', 'DESC')
      .getRawMany<{ brokerName: string; volume: string }>();

    const volumes = rows.map((r) => Number(r.volume));
    const totalVolume = volumes.reduce((s, v) => s + v, 0);
    const topSum = volumes.slice(0, topN).reduce((s, v) => s + v, 0);
    const concentrationPct = totalVolume > 0 ? Math.round((topSum / totalVolume) * 10000) / 100 : 0;

    return { stockId, date: targetDate, topN, concentrationPct, totalVolume };
  }
}

interface RawBroker {
  brokerName: string;
  buy: string;
  sell: string;
  net: string;
}

function toItem(r: RawBroker): BrokerItemDto {
  return {
    brokerName: r.brokerName,
    buy: Number(r.buy),
    sell: Number(r.sell),
    net: Number(r.net),
  };
}

import { Injectable, BadGatewayException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { CrawlerLogEntity } from '@/common/database/entities/crawler-log.entity';
import { DailyQuoteEntity } from '@/common/database/entities/daily-quote.entity';
import { MarketIndexEntity } from '@/common/database/entities/market-index.entity';
import { InstitutionalTradingEntity } from '@/common/database/entities/institutional-trading.entity';
import { MarginTradingEntity } from '@/common/database/entities/margin-trading.entity';
import { SectorPerformanceEntity } from '@/common/database/entities/sector-performance.entity';
import { NewsEntity } from '@/common/database/entities/news.entity';
import { RedisService } from '@/common/redis/redis.service';
import { CountAnomalyDto, CrawlerLogQueryDto, DataHealthDto, MissingByTableDto, PaginatedCrawlerLogDto, SummaryDto, TableHealthDto } from './dto/crawler-log.dto';

// crawler retries up to 3x with backoff (60s + 120s) before giving up,
// so the manual-trigger wait must outlast that worst case.
const TRIGGER_TIMEOUT_MS = 240_000;
const TRADING_DAYS_WINDOW = 30;
const MARKET_INDEX_STALE_BUFFER_DAYS = 1;
const NEWS_STALE_BUFFER_DAYS = 1;

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(CrawlerLogEntity)
    private readonly crawlerLogRepo: Repository<CrawlerLogEntity>,
    @InjectRepository(DailyQuoteEntity)
    private readonly dailyQuoteRepo: Repository<DailyQuoteEntity>,
    @InjectRepository(MarketIndexEntity)
    private readonly marketIndexRepo: Repository<MarketIndexEntity>,
    @InjectRepository(InstitutionalTradingEntity)
    private readonly institutionalRepo: Repository<InstitutionalTradingEntity>,
    @InjectRepository(MarginTradingEntity)
    private readonly marginRepo: Repository<MarginTradingEntity>,
    @InjectRepository(SectorPerformanceEntity)
    private readonly sectorRepo: Repository<SectorPerformanceEntity>,
    @InjectRepository(NewsEntity)
    private readonly newsRepo: Repository<NewsEntity>,
    private readonly redis: RedisService,
  ) {}

  async getCrawlerLogs(query: CrawlerLogQueryDto): Promise<PaginatedCrawlerLogDto> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    let qb = this.crawlerLogRepo.createQueryBuilder('l').orderBy('l.runAt', 'DESC');

    if (query.crawlerName) qb = qb.andWhere('l.crawlerName = :crawlerName', { crawlerName: query.crawlerName });
    if (query.status) qb = qb.andWhere('l.status = :status', { status: query.status });
    if (query.from) qb = qb.andWhere('l.runAt >= :from', { from: query.from });
    if (query.to) qb = qb.andWhere('l.runAt <= :to', { to: query.to });

    const [items, total] = await qb
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();

    return { items, total, page, pageSize };
  }

  async getCrawlerSummaries(): Promise<SummaryDto[]> {
    const rows = await this.crawlerLogRepo
      .createQueryBuilder('l')
      .distinctOn(['l.crawlerName'])
      .select('l.crawlerName', 'crawlerName')
      .addSelect('l.runAt', 'lastRunAt')
      .addSelect('l.status', 'lastStatus')
      .addSelect('l.recordsCount', 'lastRecords')
      .orderBy('l.crawlerName', 'ASC')
      .addOrderBy('l.runAt', 'DESC')
      .getRawMany<SummaryDto>();
    return rows;
  }

  async triggerCrawler(crawlerName: string): Promise<{ count: number }> {
    const requestId = randomUUID();
    const responseChannel = `crawler:trigger:response:${requestId}`;
    const subscriber = this.redis.getClient().duplicate();

    try {
      return await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new BadGatewayException('觸發逾時，crawler 可能仍在背景執行'));
        }, TRIGGER_TIMEOUT_MS);

        subscriber.subscribe(responseChannel, (err) => {
          if (err) {
            clearTimeout(timer);
            reject(new BadGatewayException('無法訂閱 crawler 回應頻道'));
          }
        });

        subscriber.on('message', (_channel, message) => {
          clearTimeout(timer);
          try {
            const data = JSON.parse(message) as { count?: number; error?: string };
            if (data.error) {
              reject(new BadGatewayException(data.error));
            } else {
              resolve({ count: data.count ?? 0 });
            }
          } catch {
            reject(new BadGatewayException('crawler 回應格式錯誤'));
          }
        });

        this.redis
          .getClient()
          .publish('crawler:trigger', JSON.stringify({ requestId, crawlerName }));
      });
    } finally {
      subscriber.disconnect();
    }
  }

  async getDataHealth(): Promise<DataHealthDto> {
    const todayStr = this.toDateStr(new Date());

    const [dailyMax, marketMax, instMax, marginMax, sectorMax, newsMax] = await Promise.all([
      this.getMaxDate(this.dailyQuoteRepo, 'date'),
      this.getMaxDate(this.marketIndexRepo, 'date'),
      this.getMaxDate(this.institutionalRepo, 'date'),
      this.getMaxDate(this.marginRepo, 'date'),
      this.getMaxDate(this.sectorRepo, 'date'),
      this.getMaxDate(this.newsRepo, 'publishedAt'),
    ]);

    // market_index 休市日不會寫入，本身的最新日期即「最後一個真交易日」，
    // 其餘交易類資料表都以此為基準比較，不靠週末/假日推算，避開國定假日誤判。
    // 但若 market_index 自己卡住太久（超過容許天數），代表它已經不是可信基準，
    // 改用週末推算，避免拿一個故障中的表去掩護其他表的落後。
    const marketIsFresh = !!marketMax && this.daysBetween(marketMax, todayStr) <= MARKET_INDEX_STALE_BUFFER_DAYS;
    const lastTradingDayStr = marketIsFresh ? marketMax! : this.toDateStr(this.lastTradingDay(new Date()));

    const tables: TableHealthDto[] = [
      this.buildTableHealth('market_index', '大盤指數', marketMax, todayStr, MARKET_INDEX_STALE_BUFFER_DAYS),
      this.buildTableHealth('daily_quotes', '每日行情', dailyMax, lastTradingDayStr, 0),
      this.buildTableHealth('institutional_trading', '三大法人', instMax, lastTradingDayStr, 0),
      this.buildTableHealth('margin_trading', '融資融券', marginMax, lastTradingDayStr, 0),
      this.buildTableHealth('sector_performance', '類股指數', sectorMax, lastTradingDayStr, 0),
      this.buildTableHealth('news', '新聞資料', newsMax, todayStr, NEWS_STALE_BUFFER_DAYS),
    ];

    const tradingDays = await this.getTradingDays();
    const [missingByTable, countAnomalies] = await Promise.all([
      this.findMissingByTable(tradingDays),
      this.findCountAnomalies(tradingDays),
    ]);

    return { tables, missingByTable, countAnomalies };
  }

  private buildTableHealth(
    tableName: string,
    label: string,
    latest: string | null,
    expected: string,
    bufferDays: number,
  ): TableHealthDto {
    const isHealthy = !!latest && this.daysBetween(latest, expected) <= bufferDays;
    const missingDays = !latest ? 999 : isHealthy ? 0 : this.daysBetween(latest, expected);
    return { tableName, label, latestDate: latest, expectedDate: expected, isHealthy, missingDays };
  }

  private async getMaxDate<T extends object>(repo: Repository<T>, column: string): Promise<string | null> {
    const result = await repo
      .createQueryBuilder('t')
      .select(`MAX(t.${column})`, 'max')
      .getRawOne<{ max: Date | string | null }>();
    return result?.max ? this.toDateStr(result.max) : null;
  }

  private async getTradingDays(): Promise<string[]> {
    const rows = await this.marketIndexRepo
      .createQueryBuilder('t')
      .select('t.date', 'date')
      .orderBy('t.date', 'DESC')
      .limit(TRADING_DAYS_WINDOW)
      .getRawMany<{ date: Date | string }>();
    return rows.map((r) => this.toDateStr(r.date));
  }

  private async findMissingByTable(tradingDays: string[]): Promise<MissingByTableDto> {
    if (tradingDays.length === 0) {
      return { daily_quotes: [], institutional_trading: [], margin_trading: [], sector_performance: [] };
    }
    const from = tradingDays[tradingDays.length - 1]!;
    const to = tradingDays[0]!;

    const missingDates = async (repo: Repository<object>): Promise<string[]> => {
      const rows = await repo
        .createQueryBuilder('t')
        .select('DISTINCT t.date', 'date')
        .where('t.date >= :from AND t.date <= :to', { from, to })
        .getRawMany<{ date: Date | string }>();
      const present = new Set(rows.map((r) => this.toDateStr(r.date)));
      return tradingDays.filter((d) => !present.has(d)).sort();
    };

    const [daily_quotes, institutional_trading, margin_trading, sector_performance] = await Promise.all([
      missingDates(this.dailyQuoteRepo as Repository<object>),
      missingDates(this.institutionalRepo as Repository<object>),
      missingDates(this.marginRepo as Repository<object>),
      missingDates(this.sectorRepo as Repository<object>),
    ]);

    return { daily_quotes, institutional_trading, margin_trading, sector_performance };
  }

  private async findCountAnomalies(tradingDays: string[]): Promise<CountAnomalyDto[]> {
    if (tradingDays.length < 3) return [];
    const from = tradingDays[tradingDays.length - 1]!;
    const to = tradingDays[0]!;

    const checkTable = async (
      repo: Repository<object>,
      tableName: string,
      label: string,
    ): Promise<CountAnomalyDto[]> => {
      const rows = await repo
        .createQueryBuilder('t')
        .select('t.date', 'date')
        .addSelect('COUNT(*)', 'cnt')
        .where('t.date >= :from AND t.date <= :to', { from, to })
        .groupBy('t.date')
        .getRawMany<{ date: Date | string; cnt: string }>();

      if (rows.length < 3) return [];

      const counts = rows.map((r) => Number(r.cnt)).sort((a, b) => a - b);
      const mid = Math.floor(counts.length / 2);
      const median = counts.length % 2 === 0
        ? (counts[mid - 1]! + counts[mid]!) / 2
        : counts[mid]!;

      const threshold = median * 0.6;
      return rows
        .filter((r) => Number(r.cnt) < threshold)
        .map((r) => ({
          tableName,
          label,
          date: this.toDateStr(r.date),
          count: Number(r.cnt),
          expectedCount: Math.round(median),
        }));
    };

    const results = await Promise.all([
      checkTable(this.dailyQuoteRepo as Repository<object>, 'daily_quotes', '每日行情'),
      checkTable(this.institutionalRepo as Repository<object>, 'institutional_trading', '三大法人'),
      checkTable(this.marginRepo as Repository<object>, 'margin_trading', '融資融券'),
      checkTable(this.sectorRepo as Repository<object>, 'sector_performance', '類股指數'),
    ]);

    return results.flat().sort((a, b) => a.date.localeCompare(b.date));
  }

  private lastTradingDay(from: Date): Date {
    const d = new Date(from);
    d.setHours(0, 0, 0, 0);
    while (d.getDay() === 0 || d.getDay() === 6) {
      d.setDate(d.getDate() - 1);
    }
    return d;
  }

  private toDateStr(d: Date | string): string {
    return typeof d === 'string' ? d.split('T')[0]! : d.toISOString().split('T')[0]!;
  }

  private daysBetween(from: string, to: string): number {
    return Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86_400_000);
  }
}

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
import { CrawlerLogQueryDto, DataHealthDto, PaginatedCrawlerLogDto, TableHealthDto } from './dto/crawler-log.dto';

const TRIGGER_TIMEOUT_MS = 120_000;
const TRADING_DAYS_WINDOW = 30;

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
    const expectedDate = this.lastTradingDay(new Date());
    const expectedDateStr = this.toDateStr(expectedDate);

    const [dailyMax, marketMax, instMax, marginMax, sectorMax, newsMax] = await Promise.all([
      this.getMaxDate(this.dailyQuoteRepo, 'date'),
      this.getMaxDate(this.marketIndexRepo, 'date'),
      this.getMaxDate(this.institutionalRepo, 'date'),
      this.getMaxDate(this.marginRepo, 'date'),
      this.getMaxDate(this.sectorRepo, 'date'),
      this.getMaxDate(this.newsRepo, 'publishedAt'),
    ]);

    const configs: Array<{ tableName: string; label: string; latest: string | null }> = [
      { tableName: 'daily_quotes', label: '每日行情', latest: dailyMax },
      { tableName: 'market_index', label: '大盤指數', latest: marketMax },
      { tableName: 'institutional_trading', label: '三大法人', latest: instMax },
      { tableName: 'margin_trading', label: '融資融券', latest: marginMax },
      { tableName: 'sector_performance', label: '類股指數', latest: sectorMax },
      { tableName: 'news', label: '新聞資料', latest: newsMax },
    ];

    const tables: TableHealthDto[] = configs.map((c) => {
      const isHealthy = !!c.latest && c.latest >= expectedDateStr;
      const missingDays = !c.latest ? 999 : isHealthy ? 0 : this.daysBetween(c.latest, expectedDateStr);
      return {
        tableName: c.tableName,
        label: c.label,
        latestDate: c.latest,
        expectedDate: expectedDateStr,
        isHealthy,
        missingDays,
      };
    });

    const missingTradingDays = await this.findMissingTradingDays(expectedDate);

    return { tables, missingTradingDays };
  }

  private async getMaxDate<T extends object>(repo: Repository<T>, column: string): Promise<string | null> {
    const result = await repo
      .createQueryBuilder('t')
      .select(`MAX(t.${column})`, 'max')
      .getRawOne<{ max: Date | string | null }>();
    return result?.max ? this.toDateStr(result.max) : null;
  }

  private async findMissingTradingDays(expectedDate: Date): Promise<string[]> {
    const days: string[] = [];
    const cursor = new Date(expectedDate);
    while (days.length < TRADING_DAYS_WINDOW) {
      if (cursor.getDay() !== 0 && cursor.getDay() !== 6) {
        days.push(this.toDateStr(cursor));
      }
      cursor.setDate(cursor.getDate() - 1);
    }

    const from = days[days.length - 1]!;
    const to = days[0]!;
    const rows = await this.dailyQuoteRepo
      .createQueryBuilder('t')
      .select('DISTINCT t.date', 'date')
      .where('t.date >= :from AND t.date <= :to', { from, to })
      .getRawMany<{ date: Date | string }>();

    const present = new Set(rows.map((r) => this.toDateStr(r.date)));
    return days.filter((d) => !present.has(d)).sort();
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
